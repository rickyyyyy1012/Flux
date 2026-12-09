import type { Playlist } from '@/types'

/** Card model shared by the album grids. */
export function toCard(playlist: Playlist): {
  id: string
  name: string
  subtitle: string
  hue: number
  artworkUrl?: string
} {
  return {
    id: playlist.id,
    name: playlist.name,
    subtitle: playlist.trackCount > 0 ? `${playlist.trackCount} songs` : playlist.badge,
    hue: playlist.hue,
    artworkUrl: playlist.artworkUrl,
  }
}
