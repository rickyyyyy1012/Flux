import type { Track } from '@/types'
import { music } from './musickit'
import { clockToSeconds, parseLrc } from '@/utils/lrc'

/**
 * Lyrics for one song.
 *
 * LRCLIB is the main source: it is free, needs no account and answers with the
 * timed LRC lines. Apple's own lyrics need a permission this build does not
 * have, so it stays a quiet fallback. Every line carries its own start time in
 * seconds, or `null` when only plain words exist. `fetchLyrics()` is the only
 * function the UI calls and it never throws.
 */

export interface LyricLine {
  /** Seconds from the start of the song; `null` for a plain line. */
  time: number | null
  text: string
}

export interface Lyrics {
  lines: LyricLine[]
  /** True when at least one line carries a time. */
  synced: boolean
  source: 'apple' | 'lrclib' | 'demo'
}

export type LyricsProvider = (track: Track) => Promise<Lyrics | null>

let provider: LyricsProvider | null = null

/** The demo page calls this once, before the app starts. */
export function setLyricsProvider(next: LyricsProvider | null): void {
  provider = next
}

const LRCLIB_API = 'https://lrclib.net/api'
/** A different recording is not the right song. */
const DURATION_TOLERANCE_SECONDS = 2

interface LrclibEntry {
  duration?: number
  instrumental?: boolean
  syncedLyrics?: string | null
  plainLyrics?: string | null
}

interface AppleLyricsPayload {
  data?: Array<{
    relationships?: {
      lyrics?: {
        data?: Array<{
          attributes?: {
            ttml?: string
            /** Apple's older plain form, when the request asks for it. */
            lyrics?: string
          }
        }>
      }
    }
  }>
}

/**
 * Apple returns the lyrics as TTML: one `<p begin="00:00:12.500">text</p>` per
 * line, with word spans inside. Only the line start times matter here.
 */
function parseAppleTtml(ttml: string): LyricLine[] {
  const lines: LyricLine[] = []
  const pattern = /<p\b[^>]*\bbegin="([^"]+)"[^>]*>([\s\S]*?)<\/p>/g
  let match = pattern.exec(ttml)
  while (match) {
    const time = clockToSeconds(match[1] ?? '')
    const text = (match[2] ?? '')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim()
    if (text) lines.push({ time: time ?? null, text })
    match = pattern.exec(ttml)
  }
  return lines
}

/**
 * Apple's lyrics endpoint through MusicKit, which adds the user token.
 * It needs a lyrics permission that this developer token does not carry, so a
 * failure here is expected and only reaches the console at debug level.
 */
async function fetchAppleLyrics(track: Track): Promise<Lyrics | null> {
  if (!track.appleId || !music.isConfigured) return null

  const storefront = music.storefrontId ?? 'us'
  const path = `/v1/catalog/${storefront}/songs/${encodeURIComponent(track.appleId)}?include=lyrics`
  const payload = await music.apiGet<AppleLyricsPayload>(path)
  const attributes = payload?.data?.[0]?.relationships?.lyrics?.data?.[0]?.attributes

  if (attributes?.ttml) {
    const lines = parseAppleTtml(attributes.ttml)
    if (lines.length) {
      return { lines, synced: lines.some((line) => line.time !== null), source: 'apple' }
    }
  }

  if (typeof attributes?.lyrics === 'string') {
    const lines = attributes.lyrics
      .split(/\r?\n/)
      .map((text) => text.trim())
      .filter(Boolean)
      .map((text) => ({ time: null, text }))
    if (lines.length) return { lines, synced: false, source: 'apple' }
  }

  return null
}

/** Reads one LRCLIB answer. A 404 is a normal "no lyrics" answer, not an error. */
async function requestLrclib(url: string): Promise<unknown> {
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    })
    if (!response.ok) {
      if (response.status !== 404) {
        console.debug(`[lyrics] LRCLIB answered ${response.status}`)
      }
      return null
    }
    return (await response.json()) as unknown
  } catch (error) {
    console.debug('[lyrics] LRCLIB request failed', error)
    return null
  }
}

/** Turns one LRCLIB row into lines, or `null` when it is another version. */
function lyricsFromEntry(value: unknown, expectedSeconds: number): Lyrics | null {
  if (!value || typeof value !== 'object') return null
  const entry = value as LrclibEntry
  if (entry.instrumental) return null
  if (
    typeof entry.duration !== 'number' ||
    Math.abs(entry.duration - expectedSeconds) > DURATION_TOLERANCE_SECONDS
  ) {
    return null
  }

  if (typeof entry.syncedLyrics === 'string' && entry.syncedLyrics.trim()) {
    const lines = parseLrc(entry.syncedLyrics)
    if (lines.some((line) => line.time !== null)) {
      return { lines, synced: true, source: 'lrclib' }
    }
  }

  if (typeof entry.plainLyrics === 'string' && entry.plainLyrics.trim()) {
    const lines = entry.plainLyrics
      .split(/\r?\n/)
      .map((text) => text.trim())
      .filter(Boolean)
      .map((text) => ({ time: null, text }))
    if (lines.length) return { lines, synced: false, source: 'lrclib' }
  }

  return null
}

/**
 * One exact lookup, then at most one search. The exact lookup needs artist,
 * title, album and the real length; the search is a single request and only
 * takes a result with lyrics and a close enough length.
 */
async function fetchLrclibLyrics(track: Track): Promise<Lyrics | null> {
  if (!track.title.trim() || !track.artist.trim()) return null

  const seconds = Math.round(track.durationMs / 1000)
  if (seconds <= 0) return null

  const query = new URLSearchParams({
    artist_name: track.artist,
    track_name: track.title,
    album_name: track.album,
    duration: String(seconds),
  })

  const exact = await requestLrclib(`${LRCLIB_API}/get?${query.toString()}`)
  const fromExact = lyricsFromEntry(exact, seconds)
  if (fromExact) return fromExact

  const term = `${track.artist} ${track.title}`.trim()
  const found = await requestLrclib(`${LRCLIB_API}/search?q=${encodeURIComponent(term)}`)
  if (!Array.isArray(found)) return null

  // The API sorts by relevance; the first good match is the best one.
  for (const item of found.slice(0, 10)) {
    const lyrics = lyricsFromEntry(item, seconds)
    if (lyrics) return lyrics
  }

  return null
}

async function fetchAppleLyricsQuietly(track: Track): Promise<Lyrics | null> {
  try {
    return await fetchAppleLyrics(track)
  } catch (error) {
    // The known 400 from the lyrics permission must not look like a bug.
    console.debug('[lyrics] Apple lyrics unavailable', error)
    return null
  }
}

/**
 * The function the views call. LRCLIB first, then Apple as a fallback. A
 * missing song, a network problem or an empty answer all end as `null`.
 */
export async function fetchLyrics(track: Track | null): Promise<Lyrics | null> {
  if (!track) return null

  try {
    const active = provider
    if (active) {
      const result = await active(track)
      return result && result.lines.length ? result : null
    }

    const lrclib = await fetchLrclibLyrics(track)
    if (lrclib) return lrclib

    const apple = await fetchAppleLyricsQuietly(track)
    return apple && apple.lines.length ? apple : null
  } catch {
    return null
  }
}
