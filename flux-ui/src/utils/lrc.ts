import type { LyricLine } from '@/services/lyrics'

/**
 * Timed lyric text, one line per entry.
 *
 * A line may carry one or more `[mm:ss.xx]` stamps; the same text is then shown
 * at each time. A line with no stamp keeps its place as plain text, so a song
 * that has only words still reads well.
 */

const STAMP = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/

/** `[1:02.35]` → 62.35 seconds. */
function toSeconds(minutes: string, seconds: string, fraction?: string): number {
  const rest = fraction ? Number(`0.${fraction}`) : 0
  return Number(minutes) * 60 + Number(seconds) + rest
}

export function parseLrc(text: string): LyricLine[] {
  const lines: LyricLine[] = []

  for (const raw of text.split(/\r?\n/)) {
    let rest = raw.trim()
    if (!rest) continue

    const times: number[] = []
    let match = STAMP.exec(rest)
    while (match) {
      times.push(toSeconds(match[1] ?? '0', match[2] ?? '0', match[3]))
      rest = rest.slice(match[0].length).trimStart()
      match = STAMP.exec(rest)
    }

    // `[ar:Artist]`, `[ti:Title]` and the other tags carry no timing.
    if (!times.length && /^\[[a-z]+:/i.test(rest)) continue

    const body = rest.trim()
    if (!times.length) {
      if (body) lines.push({ time: null, text: body })
      continue
    }
    for (const time of times) lines.push({ time, text: body })
  }

  return lines
}

/** The index of the line that is playing now; -1 before the first timed line. */
export function activeLineIndex(lines: LyricLine[], positionMs: number): number {
  let active = -1
  for (let index = 0; index < lines.length; index += 1) {
    const time = lines[index]?.time
    if (time === null || time === undefined) continue
    if (time * 1000 > positionMs) break
    active = index
  }
  return active
}

/** `[00:12.500]` → 12.5 seconds, for the Apple timings below. */
export function clockToSeconds(value: string): number | null {
  const match = /^(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?$/.exec(value.trim())
  if (!match) return null
  return toSeconds(match[1] ?? '0', match[2] ?? '0', match[3])
}
