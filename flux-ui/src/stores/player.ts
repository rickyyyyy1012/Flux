import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

import type { Playlist, Track } from '@/types'
import { t } from '@/i18n'
import { fetchAlbumTracks } from '@/services/appleMusic'
import { music } from '@/services/musickit'
import { useAuthStore } from '@/stores/auth'
import { useSettingsStore } from '@/stores/settings'

/**
 * Playback state is driven by MusicKit: queue changes start playback, and the
 * service events update position, duration and the play/pause flag.
 */
export const usePlayerStore = defineStore('player', () => {
  const queue = ref<Track[]>([])
  const index = ref(0)
  const isPlaying = ref(false)
  const positionMs = ref(0)
  const liveDurationMs = ref(0)
  const volume = ref(0.72)
  const previousVolume = ref(0.72)
  const isScrubbing = ref(false)
  const sourceName = ref<string | null>(null)
  const sourceHue = ref(348)
  const error = ref<string | null>(null)

  const currentTrack = computed<Track | null>(() => queue.value[index.value] ?? null)
  const durationMs = computed(
    () => liveDurationMs.value || currentTrack.value?.durationMs || 0,
  )
  const progress = computed(() =>
    durationMs.value > 0 ? Math.min(1, Math.max(0, positionMs.value / durationMs.value)) : 0,
  )
  const isMuted = computed(() => volume.value === 0)
  const hasQueue = computed(() => queue.value.length > 0)
  /** Everything after the current song, in play order. */
  const upcoming = computed(() => queue.value.slice(index.value + 1))
  const auth = useAuthStore()
  // Auth state is reactive; the MusicKit service is a plain object, so a computed
  // over it would cache the value from the first render.
  const canPlay = computed(() => auth.isSignedIn)
  /**
   * True while Apple's queue has the same order as the app queue, so a skip can
   * ask Apple directly instead of rebuilding the queue (which causes a gap).
   * A queue edit that MusicKit does not know about turns this off.
   */
  let appleQueueMatches = false

  function shuffled(tracks: Track[]): Track[] {
    const copy = tracks.slice()
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1))
      ;[copy[index], copy[swap]] = [copy[swap], copy[index]]
    }
    return copy
  }

  function reset(): void {
    queue.value = []
    index.value = 0
    positionMs.value = 0
    liveDurationMs.value = 0
    isPlaying.value = false
    sourceName.value = null
    appleQueueMatches = false
    music.cancelFade()
  }

  /**
   * Queues every song of the playlist at once, so the next track is already
   * buffered. Shuffle reorders the songs before they are queued.
   */
  async function playPlaylist(
    playlist: Playlist,
    startIndex = 0,
    shuffle = false,
  ): Promise<void> {
    if (!canPlay.value || !playlist.tracks.length) return

    const ordered = shuffle ? shuffled(playlist.tracks) : playlist.tracks.slice()
    const start = Math.max(0, Math.min(shuffle ? 0 : startIndex, ordered.length - 1))
    // Gapless sends the whole playlist so MusicKit can buffer the next song.
    const preload = useSettingsStore().gaplessPlayback
    const source = preload ? ordered : ordered.slice(start, start + 1)
    const ids = source
      .map((track) => track.appleId)
      .filter((id): id is string => Boolean(id))
    if (!ids.length) return

    error.value = null
    queue.value = ordered
    index.value = start
    positionMs.value = 0
    liveDurationMs.value = 0
    sourceName.value = playlist.name
    sourceHue.value = playlist.hue

    try {
      await music.playSongs(ids, preload ? index.value : 0)
      appleQueueMatches = preload
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : t('Playback failed.')
    }
  }

  async function playTrack(track: Track, context?: Playlist): Promise<void> {
    if (!canPlay.value || !track.appleId) return

    if (context?.tracks.length) {
      const at = context.tracks.findIndex((item) => item.id === track.id)
      await playPlaylist(context, at >= 0 ? at : 0)
      return
    }

    error.value = null
    queue.value = [track]
    index.value = 0
    sourceName.value = track.album || track.title
    sourceHue.value = track.hue
    positionMs.value = 0
    liveDurationMs.value = 0

    try {
      await music.playSongs([track.appleId], 0)
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : t('Playback failed.')
    }
  }

  /**
   * Starts the song at `target` and hands the rest of the queue to MusicKit,
   * so a song that follows still plays on its own.
   */
  async function startAt(target: number): Promise<void> {
    const track = queue.value[target]
    if (!canPlay.value || !track?.appleId) return
    const gapless = useSettingsStore().gaplessPlayback
    // Gapless hands the rest of the list to Apple at once. With it off, only the
    // one song goes over, so the next change is a fresh queue (a small gap).
    const source = gapless ? queue.value.slice(target) : queue.value.slice(target, target + 1)
    const ids = source
      .map((item) => item.appleId)
      .filter((id): id is string => Boolean(id))
    if (!ids.length) return

    music.cancelFade()
    index.value = target
    positionMs.value = 0
    liveDurationMs.value = 0
    try {
      await music.playSongs(ids, 0)
      appleQueueMatches = gapless
      error.value = null
    } catch (cause) {
      appleQueueMatches = false
      error.value = cause instanceof Error ? cause.message : t('Playback failed.')
    }
  }

  /** Play next: the song goes directly after the current one. */
  function insertNext(track: Track): void {
    if (!currentTrack.value) {
      queue.value = [track]
      index.value = 0
      void startAt(0)
      return
    }
    const at = index.value + 1
    queue.value = [...queue.value.slice(0, at), track, ...queue.value.slice(at)]
    appleQueueMatches = false
  }

  /** Add to queue: the song waits at the end. */
  function addToQueue(track: Track): void {
    if (!currentTrack.value) {
      queue.value = [track]
      index.value = 0
      void startAt(0)
      return
    }
    queue.value = [...queue.value, track]
    appleQueueMatches = false
  }

  /** Moves an upcoming row; both numbers count from the first upcoming song. */
  function moveUpcoming(from: number, to: number): void {
    const start = index.value + 1
    const fromAt = start + from
    const toAt = start + to
    if (fromAt <= index.value || toAt <= index.value) return
    if (fromAt >= queue.value.length || toAt >= queue.value.length) return
    if (fromAt === toAt) return
    const list = queue.value.slice()
    const [row] = list.splice(fromAt, 1)
    list.splice(toAt, 0, row)
    queue.value = list
    appleQueueMatches = false
  }

  /** Removes an upcoming row without touching the current song. */
  function removeUpcoming(relative: number): void {
    const at = index.value + 1 + relative
    if (at <= index.value || at >= queue.value.length) return
    queue.value = queue.value.filter((_track, position) => position !== at)
    appleQueueMatches = false
  }

  /** The player bar shows the message until the user dismisses it. */
  function dismissError(): void {
    error.value = null
  }

  async function toggle(): Promise<void> {
    if (!canPlay.value || !queue.value.length) return
    // A pause is a manual action: the sound returns to the slider level at once.
    music.cancelFade()
    try {
      isPlaying.value = await music.togglePlayPause()
      error.value = null
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : t('Playback failed.')
    }
  }

  async function next(): Promise<void> {
    if (!canPlay.value || !queue.value.length) return
    music.cancelFade()

    // Gapless: Apple already holds the next song, so ask it to move on instead
    // of stopping and rebuilding the queue.
    if (
      useSettingsStore().gaplessPlayback &&
      appleQueueMatches &&
      index.value + 1 < queue.value.length
    ) {
      try {
        await music.skipToNext()
        error.value = null
        return
      } catch {
        // Fall back to a fresh queue below.
      }
    }

    // The app queue decides the order, so a song added with Play next is next.
    if (index.value + 1 < queue.value.length) {
      await startAt(index.value + 1)
      return
    }
    // Past the end of the list, MusicKit keeps doing what it did before.
    try {
      await music.skipToNext()
      error.value = null
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : t('Playback failed.')
    }
  }

  async function previous(): Promise<void> {
    if (!canPlay.value || !queue.value.length) return
    music.cancelFade()
    if (positionMs.value > 4000) {
      seekTo(0)
      return
    }
    if (useSettingsStore().gaplessPlayback && appleQueueMatches && index.value > 0) {
      try {
        await music.skipToPrevious()
        return
      } catch {
        // Fall back to a fresh queue below.
      }
    }
    if (index.value > 0) {
      await startAt(index.value - 1)
      return
    }
    try {
      await music.skipToPrevious()
      error.value = null
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : t('Playback failed.')
    }
  }

  let autoplayRunning = false

  /** Settings › Autoplay Similar Tracks: continue with the album of the last song. */
  async function autoplaySimilar(): Promise<void> {
    const track = currentTrack.value
    if (autoplayRunning || !track?.appleId) return
    autoplayRunning = true
    try {
      const siblings = await fetchAlbumTracks(track.appleId, music.storefrontId)
      const known = new Set(queue.value.map((item) => item.id))
      const fresh = siblings.filter(
        (item) => item.appleId && item.id !== track.id && !known.has(item.id),
      )
      if (!fresh.length) return
      queue.value = fresh
      index.value = 0
      positionMs.value = 0
      liveDurationMs.value = 0
      await music.playSongs(
        fresh.map((item) => item.appleId as string),
        0,
      )
      appleQueueMatches = true
    } catch {
      // Autoplay is a bonus; a failed lookup leaves playback untouched.
    } finally {
      autoplayRunning = false
    }
  }

  function seekTo(ms: number): void {
    const total = durationMs.value
    const clamped = Math.min(total || ms, Math.max(0, ms))
    // A seek ends any fade; the sound must not stay quiet at the new spot.
    music.cancelFade()
    positionMs.value = clamped
    if (music.isAuthorized) music.seekTo(clamped / 1000)
  }

  function setVolume(value: number): void {
    const clamped = Math.min(1, Math.max(0, value))
    if (clamped > 0) previousVolume.value = clamped
    volume.value = clamped
    music.setVolume(clamped)
  }

  function toggleMute(): void {
    setVolume(isMuted.value ? previousVolume.value || 0.7 : 0)
  }

  music.onTimeChange((position, duration) => {
    if (isScrubbing.value) return
    positionMs.value = position
    if (duration > 0) liveDurationMs.value = duration
  })

  music.onPlaybackState((playing) => {
    isPlaying.value = playing
  })

  // The title and row highlight follow MusicKit's active item, never a click.
  music.onNowPlayingChange((songId) => {
    if (!songId) return
    const at = queue.value.findIndex((track) => track.appleId === songId || track.id === songId)
    if (at < 0 || at === index.value) return
    index.value = at
    positionMs.value = 0
    liveDurationMs.value = 0
  })

  watch(
    () => currentTrack.value?.hue,
    (hue) => {
      if (typeof hue === 'number') {
        document.documentElement.style.setProperty('--flux-hue', String(hue))
      }
    },
  )

  // Gapless off: the one queued song ended, so build the next queue here.
  // This is the intentional gap that the switch compares with gapless on.
  watch(isPlaying, (playing, wasPlaying) => {
    if (playing || !wasPlaying) return
    if (useSettingsStore().gaplessPlayback) return
    if (!queue.value.length || index.value + 1 >= queue.value.length) return
    if (durationMs.value <= 0 || positionMs.value < durationMs.value - 1200) return
    void next()
  })

  // The queue ended: stay quiet unless autoplay is on.
  watch(isPlaying, (playing) => {
    if (playing) return
    if (!useSettingsStore().autoplaySimilar) return
    if (!queue.value.length || index.value !== queue.value.length - 1) return
    if (durationMs.value <= 0 || positionMs.value < durationMs.value - 2000) return
    void autoplaySimilar()
  })

  watch(
    () => auth.isSignedIn,
    (signedIn) => {
      if (!signedIn) reset()
    },
  )

  return {
    queue,
    index,
    isPlaying,
    positionMs,
    durationMs,
    progress,
    volume,
    isScrubbing,
    isMuted,
    sourceName,
    sourceHue,
    error,
    currentTrack,
    hasQueue,
    upcoming,
    canPlay,
    playPlaylist,
    playTrack,
    startAt,
    insertNext,
    addToQueue,
    moveUpcoming,
    removeUpcoming,
    toggle,
    next,
    previous,
    seekTo,
    setVolume,
    toggleMute,
    dismissError,
    reset,
  }
})
