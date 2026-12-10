<script setup lang="ts">
import {
  AudioLines,
  ChartColumn,
  CircleHelp,
  EllipsisVertical,
  Heart,
  Home,
  Library,
  LogOut,
  Plus,
  Search,
  Settings2,
} from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import FluxMark from './FluxMark.vue'
import InlineNameInput from './InlineNameInput.vue'
import PlaylistMenu from './PlaylistMenu.vue'
import type { Playlist } from '@/types'
import { t } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { useLibraryStore } from '@/stores/library'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const library = useLibraryStore()
const ui = useUiStore()

/** The new-playlist field, the inline rename and the open menu. */
const creating = ref(false)
const renamingId = ref<string | null>(null)
const menu = ref<{ playlist: Playlist; x: number; y: number } | null>(null)
const menuTrigger = ref<HTMLElement | null>(null)

function createPlaylist(name: string): void {
  creating.value = false
  const playlist = library.createPlaylist(name)
  ui.showToast(t('Created “{name}”', { name: playlist.name }))
  void router.push(`/playlist/${playlist.id}`)
}

function closeMenu(restoreFocus = false): void {
  if (!menu.value) return
  const trigger = menuTrigger.value
  menu.value = null
  if (restoreFocus && trigger?.isConnected) {
    requestAnimationFrame(() => trigger.focus())
  }
}

function toggleMenu(event: MouseEvent, playlist: Playlist): void {
  if (menu.value?.playlist.id === playlist.id) {
    closeMenu(true)
    return
  }
  const trigger = event.currentTarget as HTMLElement
  const rect = trigger.getBoundingClientRect()
  menuTrigger.value = trigger
  menu.value = { playlist, x: rect.right - 196, y: rect.bottom + 4 }
}

function startRename(playlist: Playlist): void {
  closeMenu(false)
  renamingId.value = playlist.id
}

function renameMenuPlaylist(): void {
  if (menu.value) startRename(menu.value.playlist)
}

function deleteMenuPlaylist(): void {
  if (menu.value) deletePlaylist(menu.value.playlist)
}

function finishRename(playlist: Playlist, name: string): void {
  renamingId.value = null
  if (!library.renamePlaylist(playlist.id, name)) return
  ui.showToast(t('Renamed to “{name}”', { name: name.trim() }))
}

function deletePlaylist(playlist: Playlist): void {
  closeMenu(false)
  const wasActive = activePlaylistId.value === playlist.id
  library.deletePlaylist(playlist.id)
  ui.showToast(t('Deleted “{name}”', { name: playlist.name }))
  if (wasActive) void router.push('/')
}

const navItems = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'Search', to: '/search', icon: Search },
  { label: 'Library', to: '/library', icon: Library },
  { label: 'Liked Songs', to: '/liked', icon: Heart },
  { label: 'Your listening', to: '/listening', icon: ChartColumn },
]

const activePlaylistId = computed(() =>
  route.name === 'playlist' ? String(route.params.id) : null,
)

function isActive(path: string): boolean {
  return path === '/' ? route.path === '/' : route.path.startsWith(path)
}
</script>

<template>
  <aside class="sidebar">
    <div class="sidebar__brand">
      <span class="sidebar__mark">
        <FluxMark :size="17" />
      </span>
      <span class="sidebar__name">Flux</span>
    </div>

    <nav class="sidebar__nav" :aria-label="t('Primary')">
      <RouterLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="nav-item"
        :class="{ 'nav-item--active': isActive(item.to) }"
      >
        <component :is="item.icon" :size="17" :stroke-width="1.9" />
        <span>{{ t(item.label) }}</span>
      </RouterLink>
    </nav>

    <div class="sidebar__section">
      <p class="eyebrow sidebar__heading">{{ t('Playlists') }}</p>

      <InlineNameInput
        v-if="creating"
        :label="t('New playlist name')"
        :placeholder="t('Playlist name')"
        compact
        @save="createPlaylist"
        @cancel="creating = false"
      />
      <button v-else class="sidebar__new" type="button" @click="creating = true">
        <Plus :size="12" :stroke-width="2.4" />
        <span>{{ t('New playlist') }}</span>
      </button>

      <p v-if="library.loading && !library.playlists.length" class="sidebar__hint">
        {{ t('Loading…') }}
      </p>
      <p v-else-if="!library.playlists.length" class="sidebar__hint">
        {{ t(auth.isSignedIn ? 'No playlists yet' : 'Sign in to see playlists') }}
      </p>

      <div v-else class="sidebar__playlists">
        <div v-for="playlist in library.playlists" :key="playlist.id" class="playlist-row">
          <InlineNameInput
            v-if="renamingId === playlist.id"
            :value="playlist.name"
            :label="t('Playlist name')"
            compact
            @save="(name) => finishRename(playlist, name)"
            @cancel="renamingId = null"
          />
          <template v-else>
            <RouterLink
              :to="`/playlist/${playlist.id}`"
              class="playlist-link"
              :class="{ 'playlist-link--active': activePlaylistId === playlist.id }"
            >
              <span
                class="playlist-link__dot"
                :style="{ background: `hsl(${playlist.hue} 72% 52%)` }"
              />
              <span class="u-clip">{{ playlist.name }}</span>
            </RouterLink>
            <button
              class="playlist-row__more"
              type="button"
              :aria-label="t('More for {name}', { name: playlist.name })"
              :title="t('More')"
              aria-haspopup="menu"
              :aria-expanded="menu?.playlist.id === playlist.id"
              @click.stop="toggleMenu($event, playlist)"
            >
              <EllipsisVertical :size="13" :stroke-width="2" />
            </button>
          </template>
        </div>
      </div>
    </div>

    <div class="sidebar__footer">
      <template v-if="!auth.isSignedIn">
        <button
          class="sidebar__signin"
          type="button"
          :disabled="auth.signingIn"
          @click="auth.signIn()"
        >
          <AudioLines :size="15" :stroke-width="2" />
          <span>
            {{ t(auth.signingIn ? 'Opening Apple Music…' : 'Sign in to Apple Music') }}
          </span>
        </button>
        <p v-if="auth.error" class="sidebar__error">{{ auth.error }}</p>
      </template>

      <div v-else class="profile">
        <div class="profile__meta">
          <p class="profile__name u-clip">{{ t('Signed in') }}</p>
          <p class="profile__status u-clip">
            {{ auth.storefront ? `${t('Apple Account')} · ${auth.storefront.toUpperCase()}` : t('Apple Account') }}
          </p>
        </div>
        <button
          class="profile__action"
          type="button"
          :aria-label="t('Sign out')"
          @click="auth.signOut()"
        >
          <LogOut :size="15" :stroke-width="1.9" />
        </button>
      </div>

      <div class="sidebar__utility">
        <RouterLink
          to="/settings"
          class="settings-link"
          :class="{ 'settings-link--active': route.name === 'settings' }"
        >
          <Settings2 :size="15" :stroke-width="1.8" />
          <span>{{ t('Settings') }}</span>
        </RouterLink>
        <RouterLink
          to="/help"
          class="settings-link"
          :class="{ 'settings-link--active': route.name === 'help' }"
        >
          <CircleHelp :size="15" :stroke-width="1.8" />
          <span>{{ t('Help') }}</span>
        </RouterLink>
      </div>
    </div>
  </aside>

  <PlaylistMenu
    :playlist="menu?.playlist ?? null"
    :x="menu?.x ?? 0"
    :y="menu?.y ?? 0"
    :trigger="menuTrigger"
    @rename="renameMenuPlaylist"
    @delete="deleteMenuPlaylist"
    @close="closeMenu"
  />
</template>

<style scoped>
.sidebar {
  display: flex;
  flex-direction: column;
  width: var(--flux-sidebar-w);
  flex: 0 0 var(--flux-sidebar-w);
  height: 100%;
  padding: 18px 12px 12px;
  gap: 18px;
  background: var(--flux-sidebar);
  border-right: 1px solid var(--flux-hairline);
  backdrop-filter: blur(28px) saturate(135%);
}

.sidebar__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 8px 2px;
}

.sidebar__mark {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  color: var(--flux-text);
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.03));
  border: 1px solid var(--border-hairline-strong);
  box-shadow:
    0 8px 20px -12px rgba(0, 0, 0, 0.95),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
}

.sidebar__name {
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.03em;
}

.sidebar__nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 11px;
  height: 36px;
  padding: 0 10px;
  border-radius: 9px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--flux-text-muted);
  transition:
    background var(--motion-base) ease,
    color var(--motion-base) ease;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.045);
  color: var(--flux-text);
}

.nav-item--active {
  background: rgba(255, 255, 255, 0.075);
  color: var(--flux-text);
}

.nav-item::before {
  content: '';
  position: absolute;
  left: -12px;
  top: 50%;
  width: 2px;
  height: 16px;
  border-radius: 0 2px 2px 0;
  background: var(--flux-accent);
  box-shadow: 0 0 10px var(--flux-accent);
  opacity: 0;
  transform: translateY(-50%) scaleY(0.35);
  transform-origin: center left;
  transition:
    opacity var(--motion-base) var(--flux-ease),
    transform var(--motion-base) var(--flux-ease);
}

.nav-item--active::before {
  opacity: 1;
  transform: translateY(-50%) scaleY(1);
}

.sidebar__section {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
  gap: 8px;
}

.sidebar__heading {
  padding: 0 10px;
  font-size: 10px;
}

.sidebar__hint {
  padding: 4px 10px;
  font-size: 11.5px;
  color: var(--flux-text-dim);
}

.sidebar__new {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 550;
  color: var(--flux-text-dim);
  background: rgba(255, 255, 255, 0.03);
  border: 1px dashed var(--flux-hairline);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease,
    border-color var(--motion-quick) ease;
}

.sidebar__new:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.07);
  border-color: var(--border-hairline-strong);
}

.sidebar__new:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.sidebar__playlists {
  display: flex;
  flex-direction: column;
  gap: 1px;
  overflow-y: auto;
  min-height: 0;
  padding-right: 2px;
  mask-image: linear-gradient(to bottom, #000 92%, transparent 100%);
}

.playlist-row {
  position: relative;
}

.playlist-row__more {
  position: absolute;
  right: 2px;
  top: 50%;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  color: var(--flux-text-dim);
  opacity: 0;
  transform: translateY(-50%);
  transition:
    opacity var(--motion-quick) ease,
    color var(--motion-quick) ease,
    background var(--motion-quick) ease;
}

.playlist-row:hover .playlist-row__more,
.playlist-row:focus-within .playlist-row__more {
  opacity: 1;
}

.playlist-row__more:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.1);
}

.playlist-row__more:focus-visible {
  opacity: 1;
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.playlist-link {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 26px 7px 10px;
  border-radius: 7px;
  font-size: 12.5px;
  color: var(--flux-text-muted);
  transition:
    background var(--motion-quick) ease,
    color var(--motion-quick) ease;
}

.playlist-link:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--flux-text);
}

.playlist-link--active {
  background: rgba(255, 255, 255, 0.07);
  color: var(--flux-text);
}

.playlist-link__dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  flex: 0 0 5px;
  opacity: 0.75;
}

.sidebar__error {
  padding: 0 4px;
  font-size: 10.5px;
  line-height: 1.35;
  color: #ff9aa6;
}

.sidebar__footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--flux-hairline);
}

.sidebar__signin {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 36px;
  padding: 0 10px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(150deg, #ff4d63, #d3122c);
  box-shadow: 0 10px 22px -14px rgba(250, 45, 72, 0.9);
  transition:
    transform var(--motion-base) var(--flux-ease),
    filter var(--motion-base) ease,
    opacity var(--motion-base) ease;
}

.sidebar__signin:hover:not(:disabled) {
  filter: brightness(1.07);
  transform: translateY(-1px);
}

/* The button is filled with the accent colour, so the ring uses the text colour. */
.sidebar__signin:focus-visible {
  outline: 2px solid var(--flux-text);
  outline-offset: 2px;
}

.sidebar__signin:disabled {
  opacity: 0.65;
  cursor: progress;
}

.profile {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 6px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--flux-hairline);
}

.profile__meta {
  min-width: 0;
  flex: 1;
}

.profile__name,
.profile__status {
  margin: 0;
  line-height: 1.2;
}

.profile__name {
  font-size: 11.5px;
  font-weight: 600;
}

.profile__status {
  font-size: 10px;
  color: var(--flux-text-dim);
}

.profile__action {
  display: grid;
  place-items: center;
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  color: var(--flux-text-dim);
  transition:
    background var(--motion-quick) ease,
    color var(--motion-quick) ease;
}

.profile__action:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--flux-text);
}

.profile__action:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.settings-link {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 6px 10px;
  border-radius: 7px;
  font-size: 11.5px;
  color: var(--flux-text-dim);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease;
}

.settings-link:hover {
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.04);
}

.settings-link--active {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.07);
}
</style>
