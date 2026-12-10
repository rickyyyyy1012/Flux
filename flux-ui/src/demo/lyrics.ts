/**
 * Sample lyrics for the public demo.
 *
 * These words are written for Flux and belong to nobody else, so the demo can
 * show timed lines without using a real song. One song is timed, one has plain
 * lines only, and every other sample song has no lyrics, which shows the
 * friendly "not available" message.
 */

import type { LyricsProvider } from '@/services/lyrics'
import { parseLrc } from '@/utils/lrc'

const TIMED = `[00:07.00]Streetlights keep a slow time
[00:12.40]Radio under the bridge
[00:18.10]Windows down, the air is warm
[00:23.60]Nowhere we have to be
[00:29.80]Coastline static on the dial
[00:35.20]Half a word and then the sea
[00:41.00]You laugh and turn the volume down
[00:46.80]Just to hear the engine breathe
[00:53.00]Every mile is a page we fold
[00:59.20]Every bend a line we keep
[01:05.60]Headlights draw a long thin road
[01:11.40]Somewhere past the sleeping streets
[01:18.00]Coastline static, hold the note
[01:24.20]Let the night go by unseen
[01:30.60]Nothing here to slow us down
[01:36.80]Only distance in between
[01:45.00]Morning waits behind the hill
[01:51.60]Coffee cold in paper cups
[01:58.00]We will turn the radio up
[02:04.40]And let the static carry us
[02:12.00]Coastline static on the dial
[02:18.80]Half a word and then the sea
[02:26.00]Every mile is a page we fold
[02:33.00]Every bend a line we keep`

const PLAIN = `Soft margins on a clean white page
A pencil line that drifts and stays
Light through the blinds at half past nine
The quiet hum of a desk lamp

Page forty two and still no end
A sentence turning in my head
Outside the window, traffic slows
Someone laughs and then it goes

Write it once and read it twice
Leave the careful parts behind
Morning takes its time with us
Soft margins hold the rest of it`

const DEMO_LYRICS: Record<string, string> = {
  'demo-late-night-song-1': TIMED,
  'demo-focus-song-2': PLAIN,
}

export const demoLyricsProvider: LyricsProvider = async (track) => {
  const text = DEMO_LYRICS[track.appleId ?? ''] ?? DEMO_LYRICS[track.id]
  if (!text) return null
  const lines = parseLrc(text)
  if (!lines.length) return null
  return { lines, synced: lines.some((line) => line.time !== null), source: 'demo' }
}
