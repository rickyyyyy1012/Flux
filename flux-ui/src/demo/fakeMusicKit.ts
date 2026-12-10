/**
 * A small MusicKit stand-in for the demo: it answers the same calls the app
 * makes, keeps a fake playback position ticking and can fail one queue change
 * on purpose, so the playback error notice can be shown.
 */

import type { MusicKitInstance } from '@/services/musickit'

import {
  DEMO_SESSION_TOKEN,
  DEMO_STOREFRONT,
  findDemoSong,
  playlistResources,
  searchResultData,
  trackResourcesFor,
} from './fixtures'

interface PlaybackState {
  playing: boolean
  position: number
  duration: number
  volume: number
  queue: string[]
  index: number
}

const playback: PlaybackState = {
  playing: false,
  position: 0,
  duration: 0,
  volume: 0.72,
  queue: [],
  index: 0,
}

let failNextQueue = false
let instance: MusicKitInstance | null = null

/** Makes the next queue change reject, so the error notice appears. */
export function failNextPlayback(): void {
  failNextQueue = true
}

function applyItem(songId: string | null): void {
  const song = songId ? findDemoSong(songId) : undefined
  playback.position = 0
  playback.duration = song ? song.durationMs / 1000 : 0
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

async function apiMusic(path: string): Promise<unknown> {
  await delay(50)

  if (path.startsWith('/v1/me/storefront')) {
    return { data: [{ id: DEMO_STOREFRONT, attributes: { name: 'United Kingdom' } }] }
  }

  if (path.startsWith('/v1/me/library/playlists')) {
    if (path.includes('/tracks')) {
      const id = decodeURIComponent(path.split('/playlists/')[1]?.split('/')[0] ?? '')
      return { data: trackResourcesFor(id) }
    }
    return { data: playlistResources() }
  }

  if (path.includes('/search')) return searchResultData()

  return { data: [] }
}

function createInstance(): MusicKitInstance {
  const fake: MusicKitInstance = {
    musicUserToken: DEMO_SESSION_TOKEN,
    storefrontId: DEMO_STOREFRONT,
    isAuthorized: true,
    get isPlaying(): boolean {
      return playback.playing
    },
    get currentPlaybackTime(): number {
      return playback.position
    },
    get currentPlaybackDuration(): number {
      return playback.duration
    },
    get volume(): number {
      return playback.volume
    },
    set volume(value: number) {
      playback.volume = value
    },
    get nowPlayingItem(): { id?: string } | null {
      const id = playback.queue[playback.index]
      return id ? { id } : null
    },
    // Search answers with `results` instead of `data`; the service reads both.
    api: { music: (path: string) => apiMusic(path) as Promise<{ data?: unknown }> },
    authorize: async (): Promise<string> => DEMO_SESSION_TOKEN,
    unauthorize: async (): Promise<void> => undefined,
    setQueue: async (options: Record<string, unknown>): Promise<void> => {
      await delay(40)
      if (failNextQueue) {
        failNextQueue = false
        throw new Error('Demo error: the sample player rejected this queue.')
      }
      const songs = Array.isArray(options.songs) ? (options.songs as string[]) : []
      const start = typeof options.startWith === 'number' ? options.startWith : 0
      playback.queue = songs
      playback.index = Math.max(0, Math.min(start, songs.length - 1))
      applyItem(songs[playback.index] ?? null)
      playback.playing = songs.length > 0
    },
    play: async (): Promise<void> => {
      playback.playing = playback.duration > 0
    },
    pause: (): void => {
      playback.playing = false
    },
    stop: async (): Promise<void> => {
      playback.playing = false
    },
    seekToTime: (seconds: number): void => {
      playback.position = Math.max(0, Math.min(playback.duration, seconds))
    },
    skipToNextItem: async (): Promise<void> => {
      if (playback.index + 1 >= playback.queue.length) return
      playback.index += 1
      applyItem(playback.queue[playback.index] ?? null)
      playback.playing = true
    },
    skipToPreviousItem: async (): Promise<void> => {
      if (playback.index === 0) return
      playback.index -= 1
      applyItem(playback.queue[playback.index] ?? null)
      playback.playing = true
    },
    addEventListener: (_name: string, _listener: (event?: unknown) => void): void => undefined,
    removeEventListener: (_name: string, _listener: (event?: unknown) => void): void => undefined,
  }
  return fake
}

export function installFakeMusicKit(): void {
  instance = instance ?? createInstance()

  const musicKit = {
    configure: (): MusicKitInstance => instance as MusicKitInstance,
    getInstance: (): MusicKitInstance => instance as MusicKitInstance,
  }

  window.MusicKit = musicKit

  // The app also asks Apple directly for the account storefront. These answers
  // come from the sample data, so no token ever leaves the page.
  const realFetch = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (url.startsWith('https://api.music.apple.com')) {
      const body = await apiMusic(url.slice('https://api.music.apple.com'.length))
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }
    return realFetch(input, init)
  }

  // The real player reports time through events; here a timer does the same job.
  window.setInterval(() => {
    if (!playback.playing || playback.duration <= 0) return
    playback.position = Math.min(playback.duration, playback.position + 0.25)
    if (playback.position >= playback.duration) playback.playing = false
  }, 250)
}
