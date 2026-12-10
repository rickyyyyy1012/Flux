import type { Track } from '@/types'

/**
 * Sorting and filtering for the playlist track list.
 *
 * The functions keep the playlist position of each track, so playback and the
 * "playing" row still point at the right song after a sort or a filter.
 */

export type SortKey = 'default' | 'title' | 'artist' | 'album' | 'duration'

export interface SortOption {
  value: SortKey
  label: string
}

export const SORT_OPTIONS: SortOption[] = [
  { value: 'default', label: 'Default' },
  { value: 'title', label: 'Title' },
  { value: 'artist', label: 'Artist' },
  { value: 'album', label: 'Album' },
  { value: 'duration', label: 'Duration' },
]

export interface OrderedTrack {
  track: Track
  /** Zero-based position in the playlist's own order. */
  position: number
}

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })

/** Case-insensitive match on the title, the artist or the album. */
export function matchesQuery(track: Track, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return [track.title, track.artist, track.album].some((value) =>
    value.toLowerCase().includes(needle),
  )
}

function compareTracks(a: Track, b: Track, key: SortKey): number {
  switch (key) {
    case 'title':
      return collator.compare(a.title, b.title)
    case 'artist':
      return collator.compare(a.artist, b.artist) || collator.compare(a.title, b.title)
    case 'album':
      return collator.compare(a.album, b.album) || collator.compare(a.title, b.title)
    case 'duration':
      return a.durationMs - b.durationMs
    default:
      return 0
  }
}

/** The visible rows for one playlist view. Default order is left untouched. */
export function orderTracks(
  tracks: Track[],
  query = '',
  key: SortKey = 'default',
  ascending = true,
): OrderedTrack[] {
  const rows = tracks
    .map((track, position) => ({ track, position }))
    .filter((row) => matchesQuery(row.track, query))

  if (key === 'default') return rows

  return rows.sort((a, b) => {
    const result = compareTracks(a.track, b.track, key)
    if (result !== 0) return ascending ? result : -result
    // Equal keys keep the playlist order, so the list never jumps about.
    return a.position - b.position
  })
}
