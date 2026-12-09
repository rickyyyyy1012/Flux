import { defineStore } from 'pinia'
import { ref } from 'vue'

import type { Playlist, PlaylistSearchResults, Track } from '@/types'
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

export const useLibraryStore = defineStore('library', () => {
  const playlists = ref<Playlist[]>([])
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

  function playlistById(id: string): Playlist | undefined {
    return playlists.value.find((item) => item.id === id) ?? extras.value[id]
  }

  function remember(playlist: Playlist): void {
    if (playlists.value.some((item) => item.id === playlist.id)) return
    extras.value = { ...extras.value, [playlist.id]: playlist }
  }

  function clear(): void {
    playlists.value = []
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
      const fresh = await fetchLibraryPlaylists()
      playlists.value = fresh.map((playlist) => {
        const cached = trackCache.value[playlist.id]
        if (!cached?.length) return playlist
        return {
          ...playlist,
          tracks: cached,
          tracksLoaded: true,
          trackCount: cached.length,
        }
      })
      loaded.value = true
    } catch (cause) {
      error.value = messageOf(cause, 'Could not load your library.')
    } finally {
      loading.value = false
    }
  }

  /** Drops every cached track list, so the next visit refetches from Apple. */
  function clearTrackCache(): void {
    trackCache.value = {}
    for (const playlist of playlists.value) {
      playlist.tracks = []
      playlist.tracksLoaded = false
    }
  }

  /** Settings action: clear the cache and load the library again. */
  async function refreshAll(): Promise<void> {
    clearTrackCache()
    await refresh(true)
  }

  /** Loads every track page of a playlist the first time it is opened. */
  async function ensureTracks(playlist: Playlist): Promise<void> {
    const cached = trackCache.value[playlist.id]
    if (!playlist.tracks.length && cached?.length) {
      playlist.tracks = cached
      playlist.tracksLoaded = true
      if (!playlist.trackCount) playlist.trackCount = cached.length
      return
    }
    if (playlist.tracksLoaded || trackLoading.value[playlist.id]) return
    if (!hasUserToken() && !(await waitForUserToken(5000))) return

    trackLoading.value = { ...trackLoading.value, [playlist.id]: true }
    try {
      const tracks =
        playlist.isLibrary === false
          ? await fetchCatalogPlaylistTracks(playlist.id, music.storefrontId)
          : await fetchPlaylistTracks(playlist.id)
      playlist.tracks = tracks
      playlist.tracksLoaded = true
      if (tracks.length) playlist.trackCount = tracks.length
      trackCache.value = { ...trackCache.value, [playlist.id]: tracks }
    } catch (cause) {
      error.value = messageOf(cause, 'Could not load this playlist.')
    } finally {
      const next = { ...trackLoading.value }
      delete next[playlist.id]
      trackLoading.value = next
    }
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
      searchError.value = 'Sign in to search Apple Music.'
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
      searchError.value = messageOf(cause, 'Search failed.')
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

  return {
    playlists,
    loading,
    loaded,
    error,
    trackLoading,
    trackCache,
    searchResults,
    searching,
    searchError,
    playlistById,
    remember,
    clear,
    refresh,
    clearTrackCache,
    refreshAll,
    ensureTracks,
    search,
    clearSearch,
  }
})
