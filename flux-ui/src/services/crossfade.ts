/**
 * Soft crossfade for a player that can only play one song at a time.
 *
 * MusicKit has one player, so two songs cannot overlap. This fades the end of
 * the current song down over the last seconds, then fades the next song up at
 * its start. The volume itself lives in musickit.ts, where the slider level and
 * the fade factor are multiplied, so mute and the slider keep working.
 *
 * A seek, pause or skip cancels the fade at once (the player actions call
 * music.cancelFade()), and a track change with no fade in progress also
 * cancels it. The player can never stay stuck at zero.
 */

import { watch } from 'vue'

import { music } from '@/services/musickit'
import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'

let started = false

export function startCrossfade(): void {
  if (started) return
  started = true

  const player = usePlayerStore()
  const settings = useSettingsStore()

  let lastTrackId: string | null = null
  let fadeOutTrackId: string | null = null
  let wasFadingOut = false

  const reset = (): void => {
    fadeOutTrackId = null
    wasFadingOut = false
    music.cancelFade()
  }

  watch(
    [() => player.currentTrack?.id ?? null, () => player.isPlaying],
    ([trackId, playing]) => {
      if (!playing) {
        reset()
        lastTrackId = trackId
        return
      }

      if (trackId !== lastTrackId) {
        lastTrackId = trackId
        // Only a track that we faded out gets a fade in. A manual skip already
        // restored the volume, so the new song starts at full level.
        if (wasFadingOut && settings.crossfadeSeconds > 0) {
          music.startFade(1, settings.crossfadeSeconds * 1000)
        } else {
          music.cancelFade()
        }
        fadeOutTrackId = null
        wasFadingOut = false
      }
    },
  )

  watch(
    () => player.positionMs,
    (position) => {
      const seconds = settings.crossfadeSeconds
      const trackId = player.currentTrack?.id ?? null
      if (!seconds || !trackId || !player.isPlaying) return
      if (fadeOutTrackId === trackId) return

      const remaining = player.durationMs - position
      // The position poll runs twice a second, so allow one tick of slack.
      if (remaining <= 0 || remaining > seconds * 1000 + 600) return
      if (player.durationMs <= 0) return

      fadeOutTrackId = trackId
      wasFadingOut = true
      music.startFade(0, Math.max(300, remaining))
    },
  )

  watch(
    () => settings.crossfadeSeconds,
    (seconds) => {
      if (seconds === 0) reset()
    },
  )
}
