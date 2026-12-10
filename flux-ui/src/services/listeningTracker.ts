import { watch } from 'vue'

import { useListeningStore } from '@/stores/listening'
import { usePlayerStore } from '@/stores/player'

/**
 * Counts what the player really does: one play when a track starts, then the
 * time that passes while playback runs. A pause adds nothing.
 */

const TICK_MS = 5_000
/** A long gap (sleep, hidden window) must not land in the totals. */
const MAX_TICK_MS = TICK_MS * 3

let started = false

export function startListeningTracker(): void {
  if (started) return
  started = true

  const player = usePlayerStore()
  const listening = useListeningStore()

  let pendingPlayId: string | null = null
  let lastTick = 0

  // A new queue or a new row is the start of a possible play.
  watch(
    () => [player.queue, player.index] as const,
    () => {
      const id = player.currentTrack?.id
      if (id) pendingPlayId = id
    },
    { immediate: true },
  )

  window.setInterval(() => {
    const now = performance.now()
    const track = player.currentTrack
    if (!track || !player.isPlaying) {
      // Paused or stopped: the next resume starts a fresh stretch of time.
      lastTick = now
      return
    }

    if (pendingPlayId === track.id) {
      pendingPlayId = null
      listening.recordPlay(track)
    }

    const elapsed = lastTick ? now - lastTick : 0
    lastTick = now
    if (elapsed > 0) listening.recordTime(track, Math.min(elapsed, MAX_TICK_MS))
  }, TICK_MS)
}
