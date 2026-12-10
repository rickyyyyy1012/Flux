<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'
import { THEMES, useSettingsStore, type ThemeId } from '@/stores/settings'

import AccentPicker from '@/components/AccentPicker.vue'

import { DEMO_BULK_ID, DEMO_PLAYLISTS, bulkEnabled, demoTrackModels } from './fixtures'
import { failNextPlayback } from './fakeMusicKit'

const settings = useSettingsStore()
const player = usePlayerStore()
const library = useLibraryStore()
const route = useRoute()
const router = useRouter()

const open = ref(true)

/* Fold the panel when a playlist or the stats page opens, so the content stays clear. */
watch(
  () => route.name,
  (name) => {
    if (name === 'playlist' || name === 'listening') open.value = false
  },
)
const busy = ref(false)
const stress = ref(bulkEnabled())

const playlists = computed(() => library.playlists)
const firstPlaylistId = DEMO_PLAYLISTS[0]?.id ?? ''

function pickTheme(id: ThemeId): void {
  settings.setTheme(id)
}

function openPlaylist(id: string): void {
  if (!id) return
  void router.push(`/playlist/${id}`)
}

/** Dev-only: the 5,000-track list, so the long-list code can be seen at work. */
async function toggleStress(): Promise<void> {
  stress.value = !stress.value
  try {
    if (stress.value) window.localStorage.setItem('flux:demo:bulk', '1')
    else window.localStorage.removeItem('flux:demo:bulk')
  } catch {
    // A blocked storage leaves the flag off.
  }
  await library.refresh(true)
  if (stress.value) void router.push(`/playlist/${DEMO_BULK_ID}`)
  else if (router.currentRoute.value.path === `/playlist/${DEMO_BULK_ID}`) void router.push('/')
}

/** Sends the next queue change into the fake player's failure path. */
async function triggerError(): Promise<void> {
  if (busy.value) return
  busy.value = true
  try {
    const track = player.currentTrack ?? demoTrackModels(DEMO_PLAYLISTS[0].id)[0]
    if (!track) return
    failNextPlayback()
    await player.playTrack(track)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <aside class="demo">
    <header class="demo__head">
      <span class="demo__badge">Demo</span>
      <span class="demo__title">Sample data, not the real app</span>
      <button
        class="demo__toggle"
        type="button"
        :aria-expanded="open"
        :aria-label="open ? 'Hide demo controls' : 'Show demo controls'"
        @click="open = !open"
      >
        {{ open ? '–' : '+' }}
      </button>
    </header>

    <div v-if="open" class="demo__body">
      <p class="demo__note">
        No Apple Music account is used. Names, covers, listening numbers and likes are fake
        sample data. The playlists here are local sample data: new playlists, renames and track
        changes are saved in this browser only, and so are likes.
      </p>

      <p class="demo__label">Try it</p>
      <button class="demo__link" type="button" @click="openPlaylist(firstPlaylistId)">
        Open the Late Night Drive playlist
      </button>
      <p class="demo__hint">
        Click a track row once to start it. Then press Tab to walk the page: the focused row or
        button shows a coloured ring.
      </p>

      <p class="demo__label">Theme</p>
      <div class="demo__themes">
        <button
          v-for="item in THEMES"
          :key="item.id"
          class="demo__theme"
          :class="{ 'demo__theme--active': settings.theme === item.id }"
          type="button"
          :style="{ background: item.base, borderColor: item.accent }"
          :aria-pressed="settings.theme === item.id"
          :title="item.name"
          @click="pickTheme(item.id)"
        >
          <span class="demo__theme-dot" :style="{ background: item.accent }" />
        </button>
      </div>

      <p class="demo__label">Accent</p>
      <AccentPicker compact />

      <p class="demo__label">Playlist</p>
      <div class="demo__list">
        <button
          v-for="playlist in playlists"
          :key="playlist.id"
          class="demo__link"
          type="button"
          @click="openPlaylist(playlist.id)"
        >
          {{ playlist.name }}
        </button>
      </div>

      <button class="demo__action demo__action--ghost" type="button" @click="toggleStress">
        {{ stress ? 'Close the 5,000-track test list' : 'Open the 5,000-track test list' }}
      </button>

      <button class="demo__action" type="button" :disabled="busy" @click="triggerError">
        {{ busy ? 'Playing…' : 'Show playback error' }}
      </button>

      <p class="demo__hint">
        The error notice appears above the player bar. Close it with the X.
      </p>
    </div>
  </aside>
</template>

<style scoped>
.demo {
  position: fixed;
  /* Clear of the sidebar, so the playlist list stays readable. */
  left: calc(var(--flux-sidebar-w) + 16px);
  bottom: calc(var(--flux-player) + 12px);
  /* Below the player bar, so the playback error notice is never covered. */
  z-index: 15;
  width: 252px;
  max-height: min(52vh, 420px);
  overflow-y: auto;
  padding: 10px 12px 12px;
  border-radius: 12px;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 20px 44px -26px rgba(0, 0, 0, 0.95);
  font-size: 11.5px;
  color: var(--flux-text-muted);
}

.demo__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.demo__badge {
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent-ink);
  background: var(--accent);
}

.demo__title {
  flex: 1;
  font-size: 11px;
  font-weight: 600;
  color: var(--flux-text);
}

.demo__toggle {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  color: var(--flux-text-dim);
  background: rgba(255, 255, 255, 0.06);
}

.demo__toggle:hover {
  color: var(--flux-text);
}

.demo__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 9px;
}

.demo__note {
  font-size: 10.5px;
  line-height: 1.4;
  color: var(--flux-text-dim);
}

.demo__label {
  font-size: 9.5px;
  font-weight: 650;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--flux-text-dim);
}

.demo__themes {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 4px;
}

.demo__theme {
  position: relative;
  height: 20px;
  border-radius: 5px;
  border: 1px solid transparent;
  transition: transform var(--motion-quick) ease;
}

.demo__theme:hover {
  transform: translateY(-1px);
}

.demo__theme--active {
  box-shadow: 0 0 0 1px var(--accent);
}

.demo__theme-dot {
  position: absolute;
  left: 50%;
  bottom: 3px;
  width: 12px;
  height: 2px;
  border-radius: 999px;
  transform: translateX(-50%);
}

.demo__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.demo__link {
  padding: 5px 8px;
  border-radius: 6px;
  text-align: left;
  font-size: 11.5px;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.03);
}

.demo__link:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.08);
}

.demo__action {
  height: 30px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: #0a0b10;
  background: var(--flux-text);
}

.demo__action:hover:not(:disabled) {
  background: #fff;
}

.demo__action:disabled {
  opacity: 0.6;
  cursor: progress;
}

.demo__action--ghost {
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border-hairline-strong);
}

.demo__action--ghost:hover:not(:disabled) {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.1);
}

.demo__hint {
  font-size: 10px;
  line-height: 1.4;
  color: var(--flux-text-dim);
}
</style>
