/**
 * State relay for the mini player window.
 *
 * The main window stays the only player. It sends the current song, position
 * and playlist state to the host, which forwards them to the mini window. A
 * click on the mini art or title comes back as `player:showMain`.
 */

import { watch } from 'vue'

import { router } from '@/router'
import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'
import { isHost, onHostMessage, postToHost } from './ipc'

let started = false
let lastSentAt = 0
let lastSentPosition = -1

export function startMiniPlayerBridge(): void {
  if (!isHost || started) return
  started = true

  const player = usePlayerStore()
  const settings = useSettingsStore()

  function publish(): void {
    const track = player.currentTrack
    postToHost('mini:state', {
      title: track?.title ?? '',
      artist: track?.artist ?? '',
      album: track?.album ?? '',
      artworkUrl: track?.artworkUrl ?? '',
      hue: typeof track?.hue === 'number' ? track.hue : 348,
      isPlaying: player.isPlaying,
      positionMs: Math.round(player.positionMs),
      durationMs: Math.round(player.durationMs),
      hasQueue: player.hasQueue,
    })
    lastSentAt = Date.now()
    lastSentPosition = player.positionMs
  }

  // A song, a play/pause change or a new queue goes out at once.
  watch(
    [() => player.currentTrack?.id, () => player.isPlaying, () => player.queue.length],
    publish,
  )

  // Position follows at most once a second; a seek jumps out at once.
  watch(
    () => player.positionMs,
    (position) => {
      const jumped = Math.abs(position - lastSentPosition) > 2000
      if (!jumped && Date.now() - lastSentAt < 1000) return
      publish()
    },
  )

  watch(
    () => settings.miniAlwaysOnTop,
    (enabled) => postToHost('mini:onTop', { enabled }),
    { immediate: true },
  )

  onHostMessage((message) => {
    if (message.type !== 'player:showMain') return
    // The player bar shows the song everywhere; leave a playlist page as it is.
    if (router.currentRoute.value.name !== 'home' && router.currentRoute.value.name !== 'playlist') {
      void router.push('/')
    }
  })

  publish()
}
