import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import type { Track } from '@/types'
import { fetchLyrics, type Lyrics, type LyricLine } from '@/services/lyrics'

/**
 * Lyrics for the song in the player.
 *
 * Answers are kept per song, so opening the panel again shows the last text at
 * once. A song with no lyrics is cached as `null`, and the views then show the
 * friendly message instead of an error. The small cache also survives a
 * restart, so a played song does not hit the network again.
 */

const CACHE_KEY = 'flux:lyrics-cache'
const MAX_ENTRIES = 30

function readStoredLyrics(value: unknown): Lyrics | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  if (!Array.isArray(row.lines) || typeof row.synced !== 'boolean') return null

  const lines: LyricLine[] = []
  for (const item of row.lines) {
    if (!item || typeof item !== 'object') continue
    const line = item as Record<string, unknown>
    if (typeof line.text !== 'string') continue
    const time =
      typeof line.time === 'number' && Number.isFinite(line.time) ? line.time : null
    lines.push({ time, text: line.text.slice(0, 2000) })
  }
  if (!lines.length) return null

  const source = row.source === 'apple' || row.source === 'demo' ? row.source : 'lrclib'
  return { lines, synced: row.synced, source }
}

function readCache(): Map<string, Lyrics | null> {
  const cache = new Map<string, Lyrics | null>()
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    if (!raw) return cache
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return cache

    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (value === null) {
        cache.set(key, null)
        continue
      }
      const lyrics = readStoredLyrics(value)
      if (lyrics) cache.set(key, lyrics)
    }
  } catch {
    // A broken cache is the same as no cache.
  }
  return cache
}

export const useLyricsStore = defineStore('lyrics', () => {
  const lyrics = ref<Lyrics | null>(null)
  const loading = ref(false)
  /** True when the last answer had no lyrics for the song. */
  const unavailable = ref(false)
  /** The song the current answer belongs to. */
  const trackKey = ref<string | null>(null)

  /** Answers by song, including `null` for "nothing available". */
  const cache = readCache()
  let token = 0

  const hasLyrics = computed(() => Boolean(lyrics.value?.lines.length))
  const synced = computed(() => lyrics.value?.synced === true)

  function keyOf(track: Track): string {
    return track.appleId ?? track.id
  }

  function remember(key: string, value: Lyrics | null): void {
    cache.delete(key)
    cache.set(key, value)
    while (cache.size > MAX_ENTRIES) {
      const oldest = cache.keys().next().value
      if (oldest === undefined) break
      cache.delete(oldest)
    }

    try {
      const stored: Record<string, unknown> = {}
      for (const [id, entry] of cache) {
        stored[id] = entry === null ? null : {
          lines: entry.lines,
          synced: entry.synced,
          source: entry.source,
        }
      }
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(stored))
    } catch {
      // Storage can be blocked; the session keeps its in-memory cache.
    }
  }

  /** Loads the lyrics of `track`; a repeat call for the same song does nothing. */
  async function load(track: Track | null): Promise<void> {
    if (!track) {
      clear()
      return
    }

    const key = keyOf(track)
    if (trackKey.value === key) return

    trackKey.value = key
    const cached = cache.get(key)
    if (cached !== undefined) {
      lyrics.value = cached
      unavailable.value = cached === null
      loading.value = false
      return
    }

    lyrics.value = null
    unavailable.value = false
    loading.value = true
    const mine = ++token

    const result = await fetchLyrics(track)
    if (mine !== token) return

    remember(key, result)
    lyrics.value = result
    unavailable.value = result === null
    loading.value = false
  }

  function clear(): void {
    token += 1
    trackKey.value = null
    lyrics.value = null
    loading.value = false
    unavailable.value = false
  }

  return { lyrics, loading, unavailable, hasLyrics, synced, trackKey, load, clear }
})
