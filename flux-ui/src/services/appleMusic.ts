import { music, MusicKitError } from './musickit'
import type { Playlist, PlaylistSearchResults, Track } from '@/types'
import { t } from '@/i18n'
import { formatArtworkUrl } from '@/utils/artwork'

/**
 * Apple Music REST helpers: mapping, pagination and catalogue search.
 * All requests go through MusicKit so the user token is attached automatically.
 */

const PAGE_LIMIT = 100
const ARTWORK_SIZE = 400

async function api<T>(path: string): Promise<T> {
  try {
    return await music.apiGet<T>(path)
  } catch (cause) {
    throw cause instanceof MusicKitError
      ? cause
      : new MusicKitError(cause instanceof Error ? cause.message : String(cause))
  }
}

interface AppleArtwork {
  url?: string
  width?: number
  height?: number
}

interface AppleRelationship {
  data?: AppleResource[]
}

interface AppleResource {
  id?: string
  type?: string
  attributes?: Record<string, unknown>
  relationships?: Record<string, AppleRelationship>
}

interface AppleCollection {
  data?: AppleResource[]
  next?: string
}

interface AppleSearchResponse {
  results?: {
    playlists?: { data?: AppleResource[] }
    songs?: { data?: AppleResource[] }
  }
}

function text(value: unknown): string {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object') {
    const standard = (value as { standard?: unknown }).standard
    if (typeof standard === 'string') return standard
  }
  return ''
}

/** Apple sends playlist descriptions as escaped HTML text; show the real characters. */
function decodeDescription(value: string): string {
  if (!value.includes('&')) return value
  const doc = new DOMParser().parseFromString(value, 'text/html')
  return doc.body.textContent ?? value
}

function hueFromName(name: string): number {
  let hash = 0
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) % 360
  }
  return hash
}

function playParamsId(attributes: Record<string, unknown> | undefined): string | undefined {
  const playParams = attributes?.playParams
  if (!playParams || typeof playParams !== 'object') return undefined
  const id = (playParams as { id?: unknown }).id
  return typeof id === 'string' ? id : undefined
}

export function mapTrack(resource: AppleResource): Track {
  const attributes = resource.attributes ?? {}
  const title = text(attributes.name)
  const id = resource.id ?? playParamsId(attributes) ?? title

  return {
    id,
    appleId: playParamsId(attributes) ?? resource.id,
    title: title || t('Unknown track'),
    artist: text(attributes.artistName) || t('Unknown artist'),
    album: text(attributes.albumName) || '',
    durationMs: typeof attributes.durationInMillis === 'number' ? attributes.durationInMillis : 0,
    explicit: attributes.contentRating === 'explicit' || attributes.isExplicit === true,
    hue: hueFromName(`${title}${text(attributes.artistName)}`),
    artworkUrl: formatArtworkUrl(attributes.artwork as AppleArtwork | undefined, 200),
  }
}

export function mapPlaylist(resource: AppleResource): Playlist {
  const attributes = resource.attributes ?? {}
  const name = text(attributes.name) || t('Untitled playlist')
  const isLibrary = resource.type?.startsWith('library-') ?? false

  return {
    id: resource.id ?? name,
    appleId: playParamsId(attributes) ?? resource.id,
    name,
    description: decodeDescription(text(attributes.description)),
    badge: isLibrary ? t('Library') : 'Apple Music',
    hue: hueFromName(name),
    artworkUrl: formatArtworkUrl(attributes.artwork as AppleArtwork | undefined, ARTWORK_SIZE),
    trackCount:
      typeof attributes.trackCount === 'number'
        ? attributes.trackCount
        : Array.isArray(attributes.tracks)
          ? (attributes.tracks as unknown[]).length
          : 0,
    tracks: [],
    tracksLoaded: false,
    isLibrary,
  }
}

function nextPath(next: string | undefined): string | null {
  if (!next) return null
  return next.startsWith('https://api.music.apple.com')
    ? next.slice('https://api.music.apple.com'.length)
    : next
}

/** Loads every page of the user's library playlists. */
export async function fetchLibraryPlaylists(): Promise<Playlist[]> {
  const playlists: Playlist[] = []
  let path: string | null = `/v1/me/library/playlists?limit=${PAGE_LIMIT}`

  while (path) {
    const page: AppleCollection = await api<AppleCollection>(path)
    for (const resource of page.data ?? []) {
      playlists.push(mapPlaylist(resource))
    }
    path = nextPath(page.next)
  }

  return playlists
}

/** Loads every page of a library playlist's tracks. */
export async function fetchPlaylistTracks(playlistId: string): Promise<Track[]> {
  const tracks: Track[] = []
  const seen = new Set<string>()
  let path: string | null =
    `/v1/me/library/playlists/${encodeURIComponent(playlistId)}/tracks?limit=${PAGE_LIMIT}`

  while (path) {
    const page: AppleCollection = await api<AppleCollection>(path)
    for (const resource of page.data ?? []) {
      const track = mapTrack(resource)
      if (seen.has(track.id)) continue
      seen.add(track.id)
      tracks.push(track)
    }
    path = nextPath(page.next)
  }

  return tracks
}

/** Loads every page of a catalogue playlist's tracks. */
export async function fetchCatalogPlaylistTracks(
  playlistId: string,
  storefront: string | null,
): Promise<Track[]> {
  const market = (storefront ?? 'us').toLowerCase()
  const tracks: Track[] = []
  let path: string | null =
    `/v1/catalog/${market}/playlists/${encodeURIComponent(playlistId)}/tracks?limit=${PAGE_LIMIT}`

  while (path) {
    const page: AppleCollection = await api<AppleCollection>(path)
    for (const resource of page.data ?? []) {
      tracks.push(mapTrack(resource))
    }
    path = nextPath(page.next)
  }

  return tracks
}

/**
 * Album siblings of a song, used by the Autoplay Similar Tracks setting.
 * Returns an empty list when Apple has no album relationship.
 */
export async function fetchAlbumTracks(
  songId: string,
  storefront: string | null,
): Promise<Track[]> {
  const market = (storefront ?? 'us').toLowerCase()
  const song = await api<AppleCollection>(
    `/v1/catalog/${market}/songs/${encodeURIComponent(songId)}?include=albums`,
  )
  const albumId = song.data?.[0]?.relationships?.albums?.data?.[0]?.id
  if (!albumId) return []

  const tracks: Track[] = []
  let path: string | null =
    `/v1/catalog/${market}/albums/${encodeURIComponent(albumId)}/tracks?limit=${PAGE_LIMIT}`
  while (path) {
    const page: AppleCollection = await api<AppleCollection>(path)
    for (const resource of page.data ?? []) tracks.push(mapTrack(resource))
    path = nextPath(page.next)
  }
  return tracks
}

/** Catalogue search for songs and playlists in the user's storefront. */
export async function searchCatalog(
  term: string,
  storefront: string | null,
  limit = 25,
): Promise<PlaylistSearchResults> {
  const query = new URLSearchParams({
    term,
    types: 'songs,playlists',
    limit: String(limit),
  })
  const market = (storefront ?? 'us').toLowerCase()
  const response = await api<AppleSearchResponse>(
    `/v1/catalog/${market}/search?${query.toString()}`,
  )

  const playlists = (response.results?.playlists?.data ?? []).map(mapPlaylist)
  const tracks = (response.results?.songs?.data ?? []).map(mapTrack)
  return { playlists, tracks }
}

/** Title without guest credits, so a clean edition still matches the same song. */
function baseTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/\((?:feat|ft|with)\.?[^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function firstArtist(value: string): string {
  return value.toLowerCase().split(/[,&]/)[0]?.trim() ?? ''
}

/**
 * A clean edition of the same song in the account's storefront, if Apple has
 * one. Used only when an explicit song cannot play for this account.
 */
export async function findCleanVersion(track: Track): Promise<Track | null> {
  if (!track.title.trim() || !track.artist.trim()) return null

  try {
    const results = await searchCatalog(
      `${track.title} ${track.artist}`,
      music.storefrontId,
      15,
    )
    const wanted = baseTitle(track.title)
    const artist = firstArtist(track.artist)

    return (
      results.tracks.find(
        (item) =>
          Boolean(item.appleId) &&
          !item.explicit &&
          baseTitle(item.title) === wanted &&
          (firstArtist(item.artist).includes(artist) || artist.includes(firstArtist(item.artist))),
      ) ?? null
    )
  } catch {
    // A missing clean edition is normal; the message simply has no button.
    return null
  }
}
