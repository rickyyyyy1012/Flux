import type { Playlist, Track } from '@/types'

/**
 * The Ctrl+K box searches one flat index of songs, artists, albums, playlists
 * and a few app actions. Grouping and ranking live here so they can be tested
 * without the browser.
 */

export type CommandKind = 'action' | 'song' | 'artist' | 'album' | 'playlist'

export interface CommandItem {
  id: string
  kind: CommandKind
  title: string
  subtitle: string
  track?: Track
  playlistId?: string
}

export interface CommandGroup {
  kind: CommandKind
  label: string
  items: CommandItem[]
}

export interface CommandResults {
  groups: CommandGroup[]
  items: CommandItem[]
  total: number
}

export const COMMAND_ACTIONS: CommandItem[] = [
  { id: 'action:settings', kind: 'action', title: 'Go to Settings', subtitle: 'Open Settings' },
  { id: 'action:help', kind: 'action', title: 'Go to Help', subtitle: 'Sign in, shortcuts, data and fixes' },
  {
    id: 'action:listening',
    kind: 'action',
    title: 'Go to Your listening',
    subtitle: 'Plays, top artists and albums',
  },
  { id: 'action:theme', kind: 'action', title: 'Toggle theme', subtitle: 'Switch to the next palette' },
]

const GROUP_ORDER: CommandKind[] = ['action', 'song', 'artist', 'album', 'playlist']

const GROUP_LABEL: Record<CommandKind, string> = {
  action: 'Actions',
  song: 'Songs',
  artist: 'Artists',
  album: 'Albums',
  playlist: 'Playlists',
}

export const COMMAND_GROUP_LIMIT = 5

export interface CommandIndex {
  songs: CommandItem[]
  artists: CommandItem[]
  albums: CommandItem[]
  playlists: CommandItem[]
}

/** Builds the searchable rows; the same song in two playlists appears once. */
export function buildCommandIndex(playlists: Playlist[]): CommandIndex {
  const songs = new Map<string, CommandItem>()
  const artists = new Map<string, CommandItem>()
  const albums = new Map<string, CommandItem>()

  for (const playlist of playlists) {
    for (const track of playlist.tracks) {
      if (!songs.has(track.id)) {
        songs.set(track.id, {
          id: `song:${track.id}`,
          kind: 'song',
          title: track.title,
          subtitle: `${track.artist} · ${track.album}`,
          track,
        })
      }

      const artistKey = track.artist.trim().toLowerCase()
      if (artistKey && !artists.has(artistKey)) {
        artists.set(artistKey, {
          id: `artist:${artistKey}`,
          kind: 'artist',
          title: track.artist,
          subtitle: 'Artist',
        })
      }

      const albumKey = track.album.trim().toLowerCase()
      if (albumKey && !albums.has(albumKey)) {
        albums.set(albumKey, {
          id: `album:${albumKey}`,
          kind: 'album',
          title: track.album,
          subtitle: track.artist,
        })
      }
    }
  }

  return {
    songs: [...songs.values()],
    artists: [...artists.values()],
    albums: [...albums.values()],
    playlists: playlists.map((playlist) => ({
      id: `playlist:${playlist.id}`,
      kind: 'playlist',
      title: playlist.name,
      subtitle: `${playlist.trackCount} songs`,
      playlistId: playlist.id,
    })),
  }
}

function haystack(item: CommandItem): string {
  return `${item.title} ${item.subtitle}`.toLowerCase()
}

function matches(item: CommandItem, query: string): boolean {
  return haystack(item).includes(query)
}

/** Prefix hits sit above plain substring hits, then the name decides. */
function rankOf(item: CommandItem, query: string): number {
  const title = item.title.toLowerCase()
  if (title.startsWith(query)) return 0
  if (title.includes(query)) return 1
  return 2
}

function sorted(items: CommandItem[], query: string, limit: number): CommandItem[] {
  return items
    .filter((item) => matches(item, query))
    .sort(
      (a, b) =>
        rankOf(a, query) - rankOf(b, query) ||
        a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
    )
    .slice(0, limit)
}

/** Groups in a fixed order, with at most `limit` rows per group. */
export function searchIndex(
  index: CommandIndex,
  query: string,
  limit = COMMAND_GROUP_LIMIT,
): CommandResults {
  const trimmed = query.trim().toLowerCase()
  const source: Record<CommandKind, CommandItem[]> = {
    action: COMMAND_ACTIONS,
    song: index.songs,
    artist: index.artists,
    album: index.albums,
    playlist: index.playlists,
  }

  // An empty box shows the actions, so Enter always does something useful.
  const groups: CommandGroup[] = trimmed
    ? GROUP_ORDER.map((kind) => ({ kind, label: GROUP_LABEL[kind], items: sorted(source[kind], trimmed, limit) }))
    : [{ kind: 'action', label: GROUP_LABEL.action, items: COMMAND_ACTIONS }]

  const filled = groups.filter((group) => group.items.length > 0)
  const items = filled.flatMap((group) => group.items)
  return { groups: filled, items, total: items.length }
}

/** Convenience wrapper for callers that do not keep their own index. */
export function searchCommands(
  query: string,
  playlists: Playlist[],
  limit = COMMAND_GROUP_LIMIT,
): CommandResults {
  return searchIndex(buildCommandIndex(playlists), query, limit)
}

/** A short text for the footer, e.g. "12 results". */
export function resultCountLabel(total: number): string {
  return total === 1 ? '1 result' : `${total} results`
}
