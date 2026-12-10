import type { Track } from '@/types'
import { addPlay, addTime, prune, shiftDays, type ListeningData } from '@/utils/listening'

/**
 * Demo only: the sample listening history behind the "Your listening" page.
 * It is written once into local storage, so the real counting code can take
 * over from there. Clearing the history in Settings leaves it empty.
 */

const STORAGE_KEY = 'flux:listening'
const SEEDED_KEY = 'flux:listening:sample'

const SAMPLE: Track[] = [
  { id: 'demo-city', title: 'City in Reverse', artist: 'Ivy Parade', album: 'Motor Pool', durationMs: 214_000, hue: 348 },
  { id: 'demo-tunnel', title: 'Tunnel Vision', artist: 'Neon Ferry', album: 'Harbour Lights', durationMs: 236_000, hue: 196 },
  { id: 'demo-green', title: 'Green Light Fever', artist: 'The Toast Set', album: 'Late Checkout', durationMs: 198_000, hue: 44 },
  { id: 'demo-empty', title: 'Empty Car Park', artist: 'Ivy Parade', album: 'Motor Pool', durationMs: 251_000, hue: 268 },
  { id: 'demo-ivy', title: 'Ivy', artist: 'Paper Lamps', album: 'Small Hours', durationMs: 187_000, hue: 152 },
  { id: 'demo-motor', title: 'Motor Pool', artist: 'Harbour Static', album: 'Harbour Lights', durationMs: 242_000, hue: 214 },
  { id: 'demo-quiet', title: 'Quiet Index', artist: 'Quiet Index', album: 'Paper Trails', durationMs: 205_000, hue: 24 },
  { id: 'demo-second', title: 'Second Wind', artist: 'Paper Lamps', album: 'Small Hours', durationMs: 223_000, hue: 300 },
]

/** Plays per day, today first. Zero days leave a gap in the chart. */
const DAY_PLAN = [4, 2, 3, 0, 5, 2, 1, 3, 4, 2, 0, 3, 5, 1, 2, 4, 0, 3, 2, 5, 1, 3, 4, 2, 0, 3]

export function sampleListening(now = new Date()): ListeningData {
  let data: ListeningData = {}
  DAY_PLAN.forEach((plays, day) => {
    const date = shiftDays(now, -day)
    for (let play = 0; play < plays; play += 1) {
      const track = SAMPLE[(day * 3 + play * 2) % SAMPLE.length]
      const heard = Math.round(track.durationMs * (0.55 + ((day + play) % 4) * 0.1))
      data = addPlay(data, track, date)
      data = addTime(data, track, heard, date)
    }
  })
  return prune(data, now)
}

/** Fills the demo with sample numbers unless this browser already has some. */
export function installDemoListening(): void {
  try {
    if (window.localStorage.getItem(SEEDED_KEY)) return
    window.localStorage.setItem(SEEDED_KEY, '1')
    if (window.localStorage.getItem(STORAGE_KEY)) return
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleListening()))
  } catch {
    // A blocked storage leaves the page in its empty state.
  }
}
