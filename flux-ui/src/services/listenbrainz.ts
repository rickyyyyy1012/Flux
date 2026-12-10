/**
 * ListenBrainz scrobbling.
 *
 * The host proxy sends the two API requests, so the user token never sits in a
 * URL and never meets a cross-origin rule. This service decides when to send a
 * "playing now" event or a single listen, and keeps failed listens on disk
 * until ListenBrainz answers.
 */

import { reactive, watch } from 'vue'

import { t } from '@/i18n'
import { isHost, onHostMessage, postToHost } from '@/services/ipc'
import type { Track } from '@/types'
import { usePlayerStore } from '@/stores/player'
import { useSettingsStore, type ListenBrainzListen } from '@/stores/settings'

export type ScrobblePhase = 'idle' | 'checking' | 'connected' | 'error'

export interface ScrobblerState {
  phase: ScrobblePhase
  username: string | null
  message: string | null
}

export const scrobbler = reactive<ScrobblerState>({
  phase: 'idle',
  username: null,
  message: null,
})

interface ProxyResult {
  ok: boolean
  status: number
  body: string
}

const VALIDATE_PATH = '/1/validate-token'
const SUBMIT_PATH = '/1/submit-listens'
const MIN_TRACK_MS = 30_000
const RETRY_MS = 60_000

let started = false
let sequence = 0
let flushing = false

// One timer and one playing-now guard per track, so a poll never repeats them.
let lastTrackId: string | null = null
let lastPosition = 0
let listenedMs = 0
let startedAt = 0
let scrobbledFor: string | null = null
let nowPlayingFor: string | null = null

const pending = new Map<string, (result: ProxyResult) => void>()

export function startScrobbler(): void {
  if (started) return
  started = true

  const settings = useSettingsStore()
  const player = usePlayerStore()
  scrobbler.username = settings.listenbrainzUsername
  if (settings.listenbrainzToken) scrobbler.phase = 'connected'

  onHostMessage(handleHostMessage)

  if (settings.listenbrainzToken) {
    window.setTimeout(() => void testConnection(), 4_000)
    window.setTimeout(() => void flushQueue(), 5_000)
  }

  window.setInterval(() => void flushQueue(), RETRY_MS)
  window.addEventListener('online', () => void flushQueue())

  watch(
    [() => player.currentTrack?.id ?? null, () => player.isPlaying, () => player.positionMs],
    () => tick(),
  )

  // Turning scrobbling on in the middle of a song still sends "playing now".
  watch(
    () => settings.listenbrainzScrobbling,
    (enabled) => {
      if (!enabled || !settings.listenbrainzToken) return
      const track = player.currentTrack
      if (!track || !player.isPlaying) return
      if (durationOf(track) < MIN_TRACK_MS) return
      if (nowPlayingFor === track.id) return
      nowPlayingFor = track.id
      void sendPlayingNow(track, durationOf(track))
    },
  )
}

/** Checks the saved token and shows the account name from ListenBrainz. */
export async function testConnection(): Promise<void> {
  const settings = useSettingsStore()
  if (!settings.listenbrainzToken) {
    scrobbler.phase = 'error'
    scrobbler.message = t('Add your ListenBrainz token first.')
    return
  }

  scrobbler.phase = 'checking'
  scrobbler.message = null

  const result = await call(VALIDATE_PATH)
  const json = parseJson(result.body)
  const name = typeof json?.user_name === 'string' ? json.user_name : null

  if (result.ok && name) {
    settings.listenbrainzUsername = name
    // A valid token is the moment the switch may be on by default.
    settings.listenbrainzScrobbling = true
    scrobbler.phase = 'connected'
    scrobbler.username = name
    scrobbler.message = null
    window.setTimeout(() => void flushQueue(), 400)
    return
  }

  settings.listenbrainzUsername = null
  scrobbler.phase = 'error'
  scrobbler.username = null

  // The validate endpoint answers 200 with `valid: false` for a wrong token.
  const rejected =
    result.status === 401 || result.status === 403 || (result.ok && json?.valid === false)
  // A rejected token must not keep sending; an offline server keeps the switch.
  if (rejected) settings.listenbrainzScrobbling = false

  scrobbler.message = rejected
    ? t('The token was not accepted. Copy it again from your ListenBrainz settings.')
    : t('Could not reach ListenBrainz. Check the server address and your connection.')
}

/** Sends queued listens, one at a time, until the queue is empty or fails. */
export async function flushQueue(): Promise<void> {
  if (flushing) return

  const settings = useSettingsStore()
  if (!settings.listenbrainzScrobbling) return
  if (!settings.listenbrainzToken || !settings.listenbrainzQueue.length) return

  flushing = true
  try {
    // A short burst per attempt keeps the loop calm on a slow connection.
    for (let sent = 0; sent < 20; sent += 1) {
      const entry = useSettingsStore().listenbrainzQueue[0]
      if (!entry) return

      const result = await call(SUBMIT_PATH, {
        listen_type: 'single',
        payload: [toListen(entry)],
      })
      if (!result.ok) return

      const settingsNow = useSettingsStore()
      settingsNow.listenbrainzQueue = settingsNow.listenbrainzQueue.filter(
        (row) => row.id !== entry.id,
      )
    }
  } finally {
    flushing = false
  }
}

function tick(): void {
  const player = usePlayerStore()
  const settings = useSettingsStore()
  const track = player.currentTrack
  const id = track?.id ?? null
  const position = player.positionMs
  const enabled = settings.listenbrainzScrobbling && Boolean(settings.listenbrainzToken)

  if (id !== lastTrackId) {
    lastTrackId = id
    lastPosition = position
    listenedMs = 0
    scrobbledFor = null
    nowPlayingFor = null
    startedAt = Math.max(0, Math.floor((Date.now() - position) / 1000))

    return
  }

  if (!track) {
    lastPosition = position
    return
  }

  if (player.isPlaying && enabled) {
    const delta = position - lastPosition
    // A seek jumps much further; it does not count as listening time.
    if (delta > 0 && delta <= 2000) listenedMs += delta
  }
  lastPosition = position

  if (!enabled) return

  // Playback can start a moment after the track row changes, so this guard
  // sends "playing now" from whichever poll first sees the track playing.
  if (player.isPlaying && nowPlayingFor !== track.id) {
    const totalNow = durationOf(track)
    if (totalNow >= MIN_TRACK_MS) {
      nowPlayingFor = track.id
      void sendPlayingNow(track, totalNow)
    }
  }

  if (scrobbledFor === track.id) return

  const total = durationOf(track)
  if (total < MIN_TRACK_MS) return

  const threshold = Math.min(total / 2, 240_000)
  if (listenedMs < threshold) return

  scrobbledFor = track.id
  enqueue(track, total, startedAt || Math.floor(Date.now() / 1000))
}

function enqueue(track: Track, durationMs: number, listenedAt: number): void {
  const settings = useSettingsStore()
  const entry: ListenBrainzListen = {
    id: `${listenedAt}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    artist: track.artist,
    title: track.title,
    album: track.album,
    durationMs: Math.round(durationMs),
    listenedAt,
  }

  const duplicate = settings.listenbrainzQueue.some(
    (row) =>
      row.listenedAt === entry.listenedAt &&
      row.artist === entry.artist &&
      row.title === entry.title,
  )
  if (duplicate) return

  settings.listenbrainzQueue = [...settings.listenbrainzQueue, entry].slice(-500)
  void flushQueue()
}

function sendPlayingNow(track: Track, durationMs: number): Promise<void> {
  return call(SUBMIT_PATH, {
    listen_type: 'playing_now',
    payload: [{ track_metadata: metadata(track, durationMs) }],
  }).then(() => undefined)
}

function toListen(entry: ListenBrainzListen): Record<string, unknown> {
  return {
    listened_at: entry.listenedAt,
    track_metadata: {
      artist_name: entry.artist,
      track_name: entry.title,
      ...(entry.album ? { release_name: entry.album } : {}),
      additional_info: {
        media_player: 'Flux',
        submission_client: 'Flux',
        submission_client_version: '1.1.0',
        duration_ms: entry.durationMs,
      },
    },
  }
}

function metadata(track: Track, durationMs: number): Record<string, unknown> {
  return {
    artist_name: track.artist,
    track_name: track.title,
    ...(track.album ? { release_name: track.album } : {}),
    additional_info: {
      media_player: 'Flux',
      submission_client: 'Flux',
      submission_client_version: '1.1.0',
      duration_ms: Math.round(durationMs),
    },
  }
}

function durationOf(track: Track): number {
  const player = usePlayerStore()
  return track.durationMs || player.durationMs || 0
}

function call(path: string, body?: unknown): Promise<ProxyResult> {
  const settings = useSettingsStore()
  const token = settings.listenbrainzToken
  if (!isHost || !token) return Promise.resolve({ ok: false, status: 0, body: '' })

  return new Promise((resolve) => {
    const id = `lb-${++sequence}`
    const timer = window.setTimeout(() => {
      pending.delete(id)
      resolve({ ok: false, status: 0, body: '' })
    }, 20_000)

    pending.set(id, (result) => {
      window.clearTimeout(timer)
      resolve(result)
    })

    postToHost('listenbrainz:request', {
      id,
      path,
      server: settings.listenbrainzServer,
      token,
      body: body === undefined ? '' : JSON.stringify(body),
    })
  })
}

function handleHostMessage(message: { type: string; payload?: unknown }): void {
  if (message.type !== 'listenbrainz:result') return
  const payload = message.payload as
    | { id?: string; ok?: boolean; status?: number; body?: string }
    | undefined
  if (!payload?.id) return

  const finish = pending.get(payload.id)
  if (!finish) return
  pending.delete(payload.id)
  finish({
    ok: Boolean(payload.ok),
    status: typeof payload.status === 'number' ? payload.status : 0,
    body: typeof payload.body === 'string' ? payload.body : '',
  })
}

function parseJson(body: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(body)
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}
