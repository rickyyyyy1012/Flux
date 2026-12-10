import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/**
 * Display state for the thin player window.
 *
 * Playback never runs here. The main window is the source of truth and sends
 * every change through the host, so the mini window and the main window always
 * show the same song.
 */
export interface MiniPlayerState {
  title?: unknown
  artist?: unknown
  album?: unknown
  artworkUrl?: unknown
  hue?: unknown
  isPlaying?: unknown
  positionMs?: unknown
  durationMs?: unknown
  hasQueue?: unknown
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export const useMiniPlayerStore = defineStore('miniPlayer', () => {
  const title = ref('')
  const artist = ref('')
  const album = ref('')
  const artworkUrl = ref('')
  const hue = ref(348)
  const isPlaying = ref(false)
  const positionMs = ref(0)
  const durationMs = ref(0)
  const hasQueue = ref(false)

  const hasTrack = computed(() => title.value.length > 0)

  /** Applies one state report; missing fields fall back to empty values. */
  function apply(state: MiniPlayerState | null | undefined): void {
    if (!state || typeof state !== 'object') return
    title.value = text(state.title)
    artist.value = text(state.artist)
    album.value = text(state.album)
    artworkUrl.value = text(state.artworkUrl)
    hue.value = number(state.hue) || 348
    isPlaying.value = state.isPlaying === true
    positionMs.value = Math.max(0, number(state.positionMs))
    durationMs.value = Math.max(0, number(state.durationMs))
    hasQueue.value = state.hasQueue === true
  }

  /** While the user drags the bar, keep the local value until the seek lands. */
  function setPosition(ms: number): void {
    positionMs.value = Math.min(Math.max(0, ms), durationMs.value || ms)
  }

  return {
    title,
    artist,
    album,
    artworkUrl,
    hue,
    isPlaying,
    positionMs,
    durationMs,
    hasQueue,
    hasTrack,
    apply,
    setPosition,
  }
})
