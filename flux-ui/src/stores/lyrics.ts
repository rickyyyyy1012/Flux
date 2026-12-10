import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import type { Track } from '@/types'
import { fetchLyrics, type Lyrics } from '@/services/lyrics'

/**
 * Lyrics for the song in the player.
 *
 * Answers are kept per song, so opening the panel again shows the last text at
 * once. A song with no lyrics is cached as `null`, and the views then show the
 * friendly message instead of an error.
 */
export const useLyricsStore = defineStore('lyrics', () => {
  const lyrics = ref<Lyrics | null>(null)
  const loading = ref(false)
  /** True when the last answer had no lyrics for the song. */
  const unavailable = ref(false)
  /** The song the current answer belongs to. */
  const trackKey = ref<string | null>(null)

  /** Answers by song, including `null` for "nothing available". */
  const cache = new Map<string, Lyrics | null>()
  let token = 0

  const hasLyrics = computed(() => Boolean(lyrics.value?.lines.length))
  const synced = computed(() => lyrics.value?.synced === true)

  function keyOf(track: Track): string {
    return track.appleId ?? track.id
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

    cache.set(key, result)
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
