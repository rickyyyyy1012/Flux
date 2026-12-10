/**
 * Windows media controls (the media pop-up and the lock screen).
 *
 * The player store is the source of truth. Every meaningful change is sent to
 * the host, which publishes it through the System Media Transport Controls.
 * Media keys and pop-up buttons come back as normal player commands.
 *
 * Position reports are throttled to about one per second, and a seek that jumps
 * more than two seconds is sent at once. In a browser or the demo this file
 * does nothing.
 */

import { watch } from 'vue'

import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'
import { isHost, onHostMessage, postToHost } from './ipc'

let started = false
let lastSentAt = 0
let lastSentPosition = -1

export function startMediaSession(): void {
  if (!isHost || started) return
  started = true

  const player = usePlayerStore()
  const settings = useSettingsStore()

  function publish(): void {
    const track = player.currentTrack
    postToHost('smtc.update', {
      title: track?.title ?? '',
      artist: track?.artist ?? '',
      album: track?.album ?? '',
      artworkUrl: track?.artworkUrl ?? '',
      isPlaying: player.isPlaying,
      positionMs: Math.round(player.positionMs),
      durationMs: Math.round(player.durationMs),
    })
    lastSentAt = Date.now()
    lastSentPosition = player.positionMs
  }

  watch(
    [() => player.currentTrack?.id, () => player.isPlaying],
    () => {
      if (settings.showMediaControls) publish()
    },
  )

  watch(
    () => player.positionMs,
    (position) => {
      if (!settings.showMediaControls) return
      const jumped = Math.abs(position - lastSentPosition) > 2000
      if (!jumped && Date.now() - lastSentAt < 1000) return
      publish()
    },
  )

  watch(
    () => settings.showMediaControls,
    (enabled) => {
      postToHost('smtc.enabled', { enabled })
      if (enabled) publish()
    },
  )

  onHostMessage((message) => {
    if (message.type === 'player:seek') {
      const payload = message.payload as { positionMs?: number } | undefined
      if (typeof payload?.positionMs === 'number') player.seekTo(payload.positionMs)
      return
    }

    if (message.type === 'player:stop') {
      void (async () => {
        if (player.isPlaying) await player.toggle()
        player.seekTo(0)
      })()
    }
  })

  postToHost('smtc.enabled', { enabled: settings.showMediaControls })
  if (settings.showMediaControls && player.currentTrack) publish()
}
