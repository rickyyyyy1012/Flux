/**
 * Sends the current track to the C# host, which owns the Discord IPC client.
 * Nothing runs in a normal browser; the service is a no-op without the host.
 */

import { watch } from 'vue'

import { isHost, postToHost } from './ipc'
import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'
import { resizeArtworkUrl } from '@/utils/artwork'

/** Discord shows the progress bar from the start and end instants we send. */
const REFRESH_MS = 15_000
const ARTWORK_SIZE = 500

let started = false
let ticker: number | undefined

function stopTicker(): void {
  if (ticker === undefined) return
  window.clearInterval(ticker)
  ticker = undefined
}

/** mzstatic URLs work without their query string, which keeps them short. */
function artworkKey(url?: string): string | undefined {
  const sized = resizeArtworkUrl(url, ARTWORK_SIZE)
  return sized?.split('?')[0]
}

export function startDiscordPresence(): void {
  if (started || !isHost) return
  started = true

  const player = usePlayerStore()
  const settings = useSettingsStore()

  function send(): void {
    if (!settings.discordPresence) return

    const track = player.currentTrack
    if (!track) {
      postToHost('discord:clear')
      return
    }
    if (!player.isPlaying) {
      // The host waits 2.5s, so a skip or playlist switch keeps the presence.
      postToHost('discord:pause')
      return
    }

    postToHost('discord:update', {
      title: track.title,
      artist: track.artist,
      album: track.album || track.title,
      artworkUrl: artworkKey(track.artworkUrl) ?? null,
      positionMs: player.positionMs,
      durationMs: player.durationMs,
    })
  }

  function startTicker(): void {
    stopTicker()
    ticker = window.setInterval(send, REFRESH_MS)
  }

  watch(
    () => settings.discordPresence,
    (enabled) => {
      postToHost('discord:toggle', { enabled })
      if (!enabled) {
        stopTicker()
        postToHost('discord:clear')
        return
      }
      send()
      if (player.isPlaying) startTicker()
    },
    { immediate: true },
  )

  watch(
    () => player.currentTrack?.id,
    () => {
      if (settings.discordPresence) send()
    },
  )

  watch(
    () => player.isPlaying,
    (playing) => {
      if (!settings.discordPresence) return
      if (playing) {
        send()
        startTicker()
      } else {
        stopTicker()
        send()
      }
    },
  )
}
