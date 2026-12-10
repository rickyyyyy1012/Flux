import type { Track } from '@/types'
import { music } from './musickit'
import { clockToSeconds } from '@/utils/lrc'

/**
 * Lyrics for one song.
 *
 * Every line has its own start time in seconds, or `null` when the source has
 * only words. `fetchLyrics()` is the only function the UI calls: it answers with
 * `null` when nothing is available, so a song without lyrics never shows an
 * error. The real provider asks Apple; the demo replaces it through
 * `setLyricsProvider()`.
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
  source: 'apple' | 'demo'
}

export type LyricsProvider = (track: Track) => Promise<Lyrics | null>

let provider: LyricsProvider | null = null

/** The demo page calls this once, before the app starts. */
export function setLyricsProvider(next: LyricsProvider | null): void {
  provider = next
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
 * The native host can replace this call later; nothing else has to change.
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

/**
 * The function the views call. It never throws: a missing song, a network
 * problem or an empty answer all end as `null`, and the UI then says that the
 * song has no lyrics.
 */
export async function fetchLyrics(track: Track | null): Promise<Lyrics | null> {
  if (!track) return null
  try {
    const active = provider ?? fetchAppleLyrics
    const result = await active(track)
    if (!result || !result.lines.length) return null
    return result
  } catch {
    return null
  }
}
