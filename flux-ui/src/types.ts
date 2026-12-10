/** Apple Music artwork descriptor from the REST API. */
export interface Artwork {
  url?: string
  width?: number
  height?: number
}

export interface Track {
  id: string
  appleId?: string
  title: string
  artist: string
  album: string
  durationMs: number
  /** Apple marks the song as explicit (contentRating "explicit"). */
  explicit?: boolean
  /** Hue seed for generated artwork gradients (0-360). */
  hue: number
  artworkUrl?: string
}

export interface Playlist {
  id: string
  appleId?: string
  name: string
  description: string
  badge: string
  hue: number
  artworkUrl?: string
  trackCount: number
  tracks: Track[]
  tracksLoaded?: boolean
  /** Library playlists use /v1/me/library paths; catalogue results use /v1/catalog. */
  isLibrary?: boolean
  /** Made in Flux and saved in this browser; Apple has no copy of it. */
  isLocal?: boolean
}

export interface PlaylistSearchResults {
  playlists: Playlist[]
  tracks: Track[]
}
