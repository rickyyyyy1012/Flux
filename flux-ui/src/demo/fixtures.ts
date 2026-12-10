/**
 * Sample data for the public demo. Every name here is invented: no real
 * playlist, account or song from the user's library appears.
 */

import type { Track } from '@/types'

export const DEMO_STOREFRONT = 'gb'
export const DEMO_SESSION_TOKEN = 'demo-session-token'
export const DEMO_DEVELOPER_TOKEN = 'demo.developer.token'

/** The Apple resource shape the REST mappers read. */
export interface DemoResource {
  id: string
  type: string
  attributes: Record<string, unknown>
}

export interface DemoTrackSeed {
  title: string
  artist: string
  album: string
  durationMs: number
}

export interface DemoPlaylistSeed {
  id: string
  name: string
  description: string
  tracks: DemoTrackSeed[]
}

const MINUTE = 60_000

/** Opt-in stress list, used to show that long lists stay fast. */
export const DEMO_BULK_ID = 'demo-bulk'
export const DEMO_BULK_SIZE = 5000

const BULK_ARTISTS = [
  'Ivy Parade',
  'Neon Ferry',
  'Paper Lamps',
  'Harbour Static',
  'Quiet Index',
  'The Toast Set',
  'Busy Signal Club',
  'Harbour Lights',
]

const BULK_ALBUMS = [
  'After Hours',
  'Motor Pool',
  'Slow Signals',
  'Night Mile',
  'Reading Room',
  'Morning Plate',
  'Desk Light',
  'Late Brunch',
]

let bulkCache: DemoTrackSeed[] | null = null

/** 5,000 made-up songs, built once and reused. */
export function bulkTrackSeeds(count = DEMO_BULK_SIZE): DemoTrackSeed[] {
  if (!bulkCache) {
    bulkCache = Array.from({ length: DEMO_BULK_SIZE }, (_, index) => ({
      title: `Sample Track ${String(index + 1).padStart(4, '0')}`,
      artist: BULK_ARTISTS[index % BULK_ARTISTS.length],
      album: BULK_ALBUMS[index % BULK_ALBUMS.length],
      durationMs: 120_000 + ((index * 7919) % 180_000),
    }))
  }
  return count === DEMO_BULK_SIZE ? bulkCache : bulkCache.slice(0, count)
}

/** The stress list is never part of the normal demo: a button or `?bulk=1` adds it. */
export function bulkEnabled(): boolean {
  try {
    if (window.localStorage.getItem('flux:demo:bulk') === '1') return true
    return new URLSearchParams(window.location.search).has('bulk')
  } catch {
    return false
  }
}

function activePlaylists(): DemoPlaylistSeed[] {
  if (!bulkEnabled()) return DEMO_PLAYLISTS
  return [
    ...DEMO_PLAYLISTS,
    {
      id: DEMO_BULK_ID,
      name: 'Stress Test · 5,000 tracks',
      description: 'Sample data for the long-list check. Not part of the normal demo.',
      tracks: bulkTrackSeeds(),
    },
  ]
}

export const DEMO_PLAYLISTS: DemoPlaylistSeed[] = [
  {
    id: 'demo-late-night',
    name: 'Late Night Drive',
    description: 'Sample playlist for the Flux demo.',
    tracks: [
      { title: 'Coastline Static', artist: 'Ivy Parade', album: 'After Hours', durationMs: 3 * MINUTE + 42_000 },
      {
        title: 'Long Way Round (Extended Mix)',
        artist: 'Ivy Parade',
        album: 'After Hours',
        // 1:05:03, so the h:mm:ss fix is easy to see.
        durationMs: 3_903_000,
      },
      { title: 'Green Light Fever', artist: 'Neon Ferry', album: 'Motor Pool', durationMs: 4 * MINUTE + 8_000 },
      { title: 'Tunnel Vision', artist: 'Neon Ferry', album: 'Motor Pool', durationMs: 3 * MINUTE + 15_000 },
      { title: 'Half Past Eleven', artist: 'Paper Lamps', album: 'Slow Signals', durationMs: 2 * MINUTE + 51_000 },
      // Enough rows to make the filter and every sort order easy to see.
      { title: 'Amber Streetlights', artist: 'Ivy Parade', album: 'After Hours', durationMs: 4 * MINUTE + 37_000 },
      { title: 'City in Reverse', artist: 'Neon Ferry', album: 'Motor Pool', durationMs: 3 * MINUTE + 59_000 },
      { title: 'Quiet Engine', artist: 'Paper Lamps', album: 'Slow Signals', durationMs: 2 * MINUTE + 26_000 },
      { title: 'Low Beam', artist: 'Harbour Static', album: 'Night Mile', durationMs: 5 * MINUTE + 12_000 },
      { title: 'Second Wind', artist: 'Harbour Static', album: 'Night Mile', durationMs: 3 * MINUTE + 31_000 },
      { title: 'Empty Car Park', artist: 'Quiet Index', album: 'Reading Room', durationMs: 4 * MINUTE + 2_000 },
      { title: 'Last Exit', artist: 'The Toast Set', album: 'Morning Plate', durationMs: 2 * MINUTE + 58_000 },
    ],
  },
  {
    id: 'demo-focus',
    name: 'Focus Window',
    description: 'Quiet tracks for a work session. Sample data only.',
    tracks: [
      { title: 'Soft Margins', artist: 'Busy Signal Club', album: 'Desk Light', durationMs: 3 * MINUTE + 3_000 },
      { title: 'Page Forty Two', artist: 'Busy Signal Club', album: 'Desk Light', durationMs: 4 * MINUTE + 27_000 },
      { title: 'Rain on Glass', artist: 'Quiet Index', album: 'Reading Room', durationMs: 5 * MINUTE + 40_000 },
      { title: 'Small Hours', artist: 'Quiet Index', album: 'Reading Room', durationMs: 3 * MINUTE + 33_000 },
    ],
  },
  {
    id: 'demo-kitchen',
    name: 'Sunday Kitchen',
    description: 'Warm tracks for cooking. Sample data only.',
    tracks: [
      { title: 'Butter and Radio', artist: 'The Toast Set', album: 'Morning Plate', durationMs: 2 * MINUTE + 44_000 },
      { title: 'Warm Plate', artist: 'The Toast Set', album: 'Morning Plate', durationMs: 3 * MINUTE + 58_000 },
      { title: 'Second Cup', artist: 'Harbour Lights', album: 'Late Brunch', durationMs: 4 * MINUTE + 12_000 },
    ],
  },
]

export interface DemoSong {
  id: string
  title: string
  artist: string
  album: string
  durationMs: number
}

const SONG_INDEX = new Map<string, DemoSong>()

for (const playlist of DEMO_PLAYLISTS) {
  playlist.tracks.forEach((track, index) => {
    const id = `${playlist.id}-song-${index + 1}`
    SONG_INDEX.set(id, { ...track, id })
  })
}

export function findDemoSong(id: string): DemoSong | undefined {
  const known = SONG_INDEX.get(id)
  if (known) return known

  const prefix = `${DEMO_BULK_ID}-song-`
  if (id.startsWith(prefix)) {
    const seed = bulkTrackSeeds()[Number(id.slice(prefix.length)) - 1]
    if (seed) return { ...seed, id }
  }
  return undefined
}

/**
 * Sample likes, so the Liked Songs page has rows. The demo keeps likes in this
 * browser only: nothing is sent to Apple.
 */
export function seedDemoLikes(): void {
  try {
    const raw = window.localStorage.getItem('flux:settings')
    const stored = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
    if (Array.isArray(stored.likes)) return

    const picks = [
      { playlist: 'demo-late-night', index: 0 },
      { playlist: 'demo-late-night', index: 6 },
      { playlist: 'demo-kitchen', index: 2 },
    ]
    stored.likes = picks.flatMap(({ playlist, index }) => {
      const source = DEMO_PLAYLISTS.find((item) => item.id === playlist)
      const seed = source?.tracks[index]
      if (!source || !seed) return []
      return [
        {
          id: `${source.id}-track-${index + 1}`,
          appleId: `${source.id}-song-${index + 1}`,
          title: seed.title,
          artist: seed.artist,
          album: seed.album,
          durationMs: seed.durationMs,
          hue: (source.name.length * 37 + index * 53) % 360,
        },
      ]
    })
    window.localStorage.setItem('flux:settings', JSON.stringify(stored))
  } catch {
    // Storage can be blocked; the page then starts with no likes.
  }
}

export function playlistResources(): DemoResource[] {
  return activePlaylists().map((playlist) => ({
    id: playlist.id,
    type: 'library-playlists',
    attributes: {
      name: playlist.name,
      description: playlist.description,
      trackCount: playlist.tracks.length,
      playParams: { id: playlist.id, type: 'playlist' },
    },
  }))
}

export function trackResourcesFor(playlistId: string): DemoResource[] {
  const playlist = activePlaylists().find((item) => item.id === playlistId)
  if (!playlist) return []

  return playlist.tracks.map((track, index) => ({
    id: `${playlist.id}-track-${index + 1}`,
    type: 'library-songs',
    attributes: {
      name: track.title,
      artistName: track.artist,
      albumName: track.album,
      durationInMillis: track.durationMs,
      playParams: { id: `${playlist.id}-song-${index + 1}`, type: 'song' },
    },
  }))
}

/**
 * Track models for the demo panel, so a button can start playback. This file
 * must not import app modules: services/ipc.ts reads `isHost` when it loads,
 * and the fake host has to be in place before that happens.
 */
export function demoTrackModels(playlistId: string): Track[] {
  const playlist = activePlaylists().find((item) => item.id === playlistId)
  if (!playlist) return []

  return trackResourcesFor(playlistId).map((resource, index) => {
    const seed = playlist.tracks[index]
    return {
      id: resource.id,
      appleId: `${playlist.id}-song-${index + 1}`,
      title: seed?.title ?? 'Unknown track',
      artist: seed?.artist ?? 'Unknown artist',
      album: seed?.album ?? '',
      durationMs: seed?.durationMs ?? 0,
      hue: (playlist.name.length * 37 + index * 53) % 360,
    }
  })
}

export function searchResultData(): { results: Record<string, { data: DemoResource[] }> } {
  const songs = DEMO_PLAYLISTS[0]?.tracks.slice(0, 2) ?? []
  return {
    results: {
      songs: {
        data: songs.map((track, index) => ({
          id: `demo-search-song-${index + 1}`,
          type: 'songs',
          attributes: {
            name: track.title,
            artistName: track.artist,
            albumName: track.album,
            durationInMillis: track.durationMs,
            playParams: { id: `demo-search-song-${index + 1}`, type: 'song' },
          },
        })),
      },
      playlists: {
        data: playlistResources().slice(0, 1).map((playlist) => ({
          ...playlist,
          type: 'playlists',
        })),
      },
    },
  }
}
