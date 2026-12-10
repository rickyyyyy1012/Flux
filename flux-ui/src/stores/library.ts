import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

import type { Playlist, PlaylistSearchResults, Track } from '@/types'
import { t } from '@/i18n'
import {
  fetchCatalogPlaylistTracks,
  fetchLibraryPlaylists,
  fetchPlaylistTracks,
  searchCatalog,
} from '@/services/appleMusic'
import { music } from '@/services/musickit'

function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback
}

/** The live MusicKit singleton owns the token; read it directly so a stale service
 * copy can never hide an authorized session. */
function hasUserToken(): boolean {
  return Boolean(window.MusicKit?.getInstance?.()?.musicUserToken) || Boolean(music.userToken)
}

/** Apple's token is applied a few seconds after configure; wait instead of giving up. */
async function waitForUserToken(timeoutMs = 20000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline && !hasUserToken()) {
    await new Promise((resolve) => window.setTimeout(resolve, 200))
  }
  return hasUserToken()
}

function hueFromText(value: string): number {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 360
  }
  return hash
}

/**
 * Playlist edits are saved on this device.
 *
 * Apple Music offers two write calls for the library: POST /v1/me/library/playlists
 * (create) and POST /v1/me/library/playlists/{id}/tracks (add at the end). It has
 * no call that renames a playlist, deletes one or removes a track, and MusicKit's
 * `api` object only sends GET requests. A playlist created through Apple could
 * then never be renamed or deleted here, so every change is applied in this app
 * and kept in this browser. The UI says "Saved on this device only" because of it.
 */
const EDITS_KEY = 'flux:playlist-edits'

interface PlaylistEdits {
  /** Playlists made in Flux; they exist nowhere else. */
  created: Playlist[]
  renamed: Record<string, string>
  deleted: string[]
  added: Record<string, Track[]>
  removed: Record<string, string[]>
}

function emptyEdits(): PlaylistEdits {
  return { created: [], renamed: {}, deleted: [], added: {}, removed: {} }
}

function readTracks(value: unknown): Track[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is Track =>
      Boolean(item) && typeof (item as Track).id === 'string' && typeof (item as Track).title === 'string',
  )
}

/** Stored edits come from the browser, so every field is checked. */
function readEdits(): PlaylistEdits {
  try {
    const raw = window.localStorage.getItem(EDITS_KEY)
    if (!raw) return emptyEdits()
    const parsed = JSON.parse(raw) as Partial<PlaylistEdits>
    const created = Array.isArray(parsed.created)
      ? parsed.created.flatMap((item) => {
          const playlist = item as Playlist
          if (typeof playlist?.id !== 'string' || typeof playlist.name !== 'string') return []
          return [{ ...playlist, tracks: readTracks(playlist.tracks), isLocal: true }]
        })
      : []
    const records = (value: unknown): Record<string, string[]> => {
      const out: Record<string, string[]> = {}
      if (!value || typeof value !== 'object') return out
      for (const [key, list] of Object.entries(value)) {
        if (Array.isArray(list)) out[key] = list.filter((id): id is string => typeof id === 'string')
      }
      return out
    }
    const added: Record<string, Track[]> = {}
    if (parsed.added && typeof parsed.added === 'object') {
      for (const [key, list] of Object.entries(parsed.added)) added[key] = readTracks(list)
    }
    const renamed: Record<string, string> = {}
    if (parsed.renamed && typeof parsed.renamed === 'object') {
      for (const [key, name] of Object.entries(parsed.renamed)) {
        if (typeof name === 'string' && name.trim()) renamed[key] = name
      }
    }
    return {
      created,
      renamed,
      deleted: Array.isArray(parsed.deleted)
        ? parsed.deleted.filter((id): id is string => typeof id === 'string')
        : [],
      added,
      removed: records(parsed.removed),
    }
  } catch {
    return emptyEdits()
  }
}

export const useLibraryStore = defineStore('library', () => {
  /** The playlists Apple sent; `playlists` below shows them with the edits. */
  const remote = ref<Playlist[]>([])
  const edits = ref<PlaylistEdits>(readEdits())
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref<string | null>(null)
  const trackLoading = ref<Record<string, boolean>>({})
  /** Tracks by playlist id, so revisiting a playlist never refetches. */
  const trackCache = ref<Record<string, Track[]>>({})
  /** Catalogue playlists opened from search are kept here so the route can show them. */
  const extras = ref<Record<string, Playlist>>({})

  const searchResults = ref<PlaylistSearchResults>({ playlists: [], tracks: [] })
  const searching = ref(false)
  const searchError = ref<string | null>(null)
  let searchSequence = 0

  /** Apple's playlist with this device's renames and track changes applied. */
  function merged(playlist: Playlist): Playlist {
    const cached = trackCache.value[playlist.id]
    const base = cached?.length ? cached : playlist.tracks
    const removed = new Set(edits.value.removed[playlist.id] ?? [])
    const added = edits.value.added[playlist.id] ?? []
    const tracks = [...base.filter((track) => !removed.has(track.id)), ...added]
    const tracksLoaded = playlist.tracksLoaded === true || Boolean(cached)
    const trackCount = tracksLoaded ? tracks.length : playlist.trackCount + added.length
    return {
      ...playlist,
      name: edits.value.renamed[playlist.id] ?? playlist.name,
      tracks,
      tracksLoaded,
      trackCount: Math.max(0, trackCount),
    }
  }

  const playlists = computed<Playlist[]>(() => {
    const rows: Playlist[] = edits.value.created.map((playlist) => ({
      ...playlist,
      trackCount: playlist.tracks.length,
    }))
    for (const playlist of remote.value) {
      if (edits.value.deleted.includes(playlist.id)) continue
      rows.push(merged(playlist))
    }
    return rows
  })

  /** Catalogue playlists are read-only; library ones and local ones can change. */
  const editablePlaylists = computed(() => playlists.value.filter((item) => isEditable(item)))

  function isEditable(playlist: Playlist): boolean {
    return playlist.isLibrary !== false
  }

  function playlistById(id: string): Playlist | undefined {
    return playlists.value.find((item) => item.id === id) ?? extras.value[id]
  }

  function remember(playlist: Playlist): void {
    if (playlists.value.some((item) => item.id === playlist.id)) return
    extras.value = { ...extras.value, [playlist.id]: playlist }
  }

  function clear(): void {
    remote.value = []
    extras.value = {}
    trackCache.value = {}
    loaded.value = false
    error.value = null
    searchResults.value = { playlists: [], tracks: [] }
    searchError.value = null
  }

  async function refresh(force = false): Promise<void> {
    if (!hasUserToken() && !(await waitForUserToken())) {
      clear()
      return
    }
    if (loading.value || (loaded.value && !force)) return

    loading.value = true
    error.value = null
    try {
      remote.value = await fetchLibraryPlaylists()
      loaded.value = true
    } catch (cause) {
      error.value = messageOf(cause, t('Could not load your library.'))
    } finally {
      loading.value = false
    }
  }

  /** Drops every cached track list, so the next visit refetches from Apple. */
  function clearTrackCache(): void {
    trackCache.value = {}
  }

  /** Settings action: clear the cache and load the library again. */
  async function refreshAll(): Promise<void> {
    clearTrackCache()
    await refresh(true)
  }

  /** Loads every track page of a playlist the first time it is opened. */
  async function ensureTracks(playlist: Playlist): Promise<void> {
    if (playlist.isLocal) return
    if (playlist.tracksLoaded || trackLoading.value[playlist.id]) return
    if (!hasUserToken() && !(await waitForUserToken(5000))) return

    trackLoading.value = { ...trackLoading.value, [playlist.id]: true }
    try {
      const tracks =
        playlist.isLibrary === false
          ? await fetchCatalogPlaylistTracks(playlist.id, music.storefrontId)
          : await fetchPlaylistTracks(playlist.id)
      trackCache.value = { ...trackCache.value, [playlist.id]: tracks }
      playlist.tracksLoaded = true
    } catch (cause) {
      error.value = messageOf(cause, t('Could not load this playlist.'))
    } finally {
      const next = { ...trackLoading.value }
      delete next[playlist.id]
      trackLoading.value = next
    }
  }

  /** Makes a playlist that lives in this app; Apple never hears about it. */
  function createPlaylist(name: string): Playlist {
    const clean = name.trim() || t('New playlist')
    const id = `local-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`
    const playlist: Playlist = {
      id,
      name: clean,
      description: '',
      badge: t('On this device'),
      hue: hueFromText(clean),
      trackCount: 0,
      tracks: [],
      tracksLoaded: true,
      isLibrary: true,
      isLocal: true,
    }
    edits.value.created = [playlist, ...edits.value.created]
    return playlist
  }

  function renamePlaylist(id: string, name: string): boolean {
    const clean = name.trim()
    if (!clean) return false
    const local = edits.value.created.find((item) => item.id === id)
    if (local) {
      edits.value.created = edits.value.created.map((item) =>
        item.id === id ? { ...item, name: clean, hue: hueFromText(clean) } : item,
      )
      return true
    }
    if (!playlists.value.some((item) => item.id === id)) return false
    edits.value.renamed = { ...edits.value.renamed, [id]: clean }
    if (extras.value[id]) extras.value = { ...extras.value, [id]: { ...extras.value[id], name: clean } }
    return true
  }

  function deletePlaylist(id: string): void {
    if (edits.value.created.some((item) => item.id === id)) {
      edits.value.created = edits.value.created.filter((item) => item.id !== id)
    } else if (playlists.value.some((item) => item.id === id) || extras.value[id]) {
      edits.value.deleted = [...edits.value.deleted, id]
    } else {
      return
    }
    delete extras.value[id]
    const drop = <T>(map: Record<string, T>, key: string): Record<string, T> => {
      const next = { ...map }
      delete next[key]
      return next
    }
    edits.value.renamed = drop(edits.value.renamed, id)
    edits.value.added = drop(edits.value.added, id)
    edits.value.removed = drop(edits.value.removed, id)
  }

  /** Puts the song at the end of the playlist. */
  function addTrackToPlaylist(id: string, track: Track): boolean {
    const local = edits.value.created.find((item) => item.id === id)
    if (local) {
      edits.value.created = edits.value.created.map((item) =>
        item.id === id ? { ...item, tracks: [...item.tracks, track], trackCount: item.tracks.length + 1 } : item,
      )
      return true
    }
    if (!playlists.value.some((item) => item.id === id)) return false
    const added = edits.value.added[id] ?? []
    edits.value.added = { ...edits.value.added, [id]: [...added, track] }
    // A song that was removed before comes back instead of being listed twice.
    const removed = edits.value.removed[id] ?? []
    if (removed.includes(track.id)) {
      edits.value.removed = { ...edits.value.removed, [id]: removed.filter((key) => key !== track.id) }
    }
    return true
  }

  function removeTrackFromPlaylist(id: string, trackId: string): boolean {
    const local = edits.value.created.find((item) => item.id === id)
    if (local) {
      edits.value.created = edits.value.created.map((item) =>
        item.id === id
          ? { ...item, tracks: item.tracks.filter((track) => track.id !== trackId), trackCount: 0 }
          : item,
      )
      return true
    }
    const added = edits.value.added[id] ?? []
    if (added.some((track) => track.id === trackId)) {
      edits.value.added = { ...edits.value.added, [id]: added.filter((track) => track.id !== trackId) }
      return true
    }
    if (!playlists.value.some((item) => item.id === id)) return false
    const removed = edits.value.removed[id] ?? []
    if (!removed.includes(trackId)) {
      edits.value.removed = { ...edits.value.removed, [id]: [...removed, trackId] }
    }
    return true
  }

  async function search(term: string): Promise<void> {
    const trimmed = term.trim()
    searchSequence += 1
    const sequence = searchSequence

    if (!trimmed) {
      searchResults.value = { playlists: [], tracks: [] }
      searching.value = false
      searchError.value = null
      return
    }
    if (!hasUserToken()) {
      searchResults.value = { playlists: [], tracks: [] }
      searchError.value = t('Sign in to search Apple Music.')
      return
    }

    searching.value = true
    searchError.value = null
    try {
      const results = await searchCatalog(trimmed, music.storefrontId)
      if (sequence !== searchSequence) return
      searchResults.value = results
    } catch (cause) {
      if (sequence !== searchSequence) return
      searchResults.value = { playlists: [], tracks: [] }
      searchError.value = messageOf(cause, t('Search failed.'))
    } finally {
      if (sequence === searchSequence) searching.value = false
    }
  }

  function clearSearch(): void {
    searchSequence += 1
    searchResults.value = { playlists: [], tracks: [] }
    searchError.value = null
    searching.value = false
  }

  watch(
    edits,
    () => {
      try {
        window.localStorage.setItem(EDITS_KEY, JSON.stringify(edits.value))
      } catch {
        // Storage can be blocked; the change still holds for this session.
      }
    },
    { deep: true },
  )

  return {
    playlists,
    editablePlaylists,
    loading,
    loaded,
    error,
    trackLoading,
    trackCache,
    searchResults,
    searching,
    searchError,
    isEditable,
    playlistById,
    remember,
    clear,
    refresh,
    clearTrackCache,
    refreshAll,
    ensureTracks,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    search,
    clearSearch,
  }
})
