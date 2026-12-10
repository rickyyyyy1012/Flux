<script setup lang="ts">
import { ArrowLeft, EllipsisVertical } from 'lucide-vue-next'
import { computed, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'

import InlineNameInput from '@/components/InlineNameInput.vue'
import PlaylistHero from '@/components/PlaylistHero.vue'
import PlaylistMenu from '@/components/PlaylistMenu.vue'
import TrackList from '@/components/TrackList.vue'
import TrackToolbar from '@/components/TrackToolbar.vue'
import { t } from '@/i18n'
import { useDeferredValue } from '@/composables/useDeferredValue'
import { useAuthStore } from '@/stores/auth'
import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'
import { useUiStore } from '@/stores/ui'
import { orderTracks, type SortKey } from '@/utils/trackOrder'

const props = defineProps<{ id: string }>()

const auth = useAuthStore()
const library = useLibraryStore()
const player = usePlayerStore()
const ui = useUiStore()
const router = useRouter()

const playlist = computed(() => library.playlistById(props.id))
const editable = computed(() => Boolean(playlist.value && library.isEditable(playlist.value)))
const renaming = ref(false)
const menu = ref<{ x: number; y: number } | null>(null)
const menuTrigger = ref<HTMLElement | null>(null)

function closeMenu(restoreFocus = false): void {
  if (!menu.value) return
  const trigger = menuTrigger.value
  menu.value = null
  if (restoreFocus && trigger?.isConnected) {
    requestAnimationFrame(() => trigger.focus())
  }
}

function toggleMenu(event: MouseEvent): void {
  if (menu.value) {
    closeMenu(true)
    return
  }
  const trigger = event.currentTarget as HTMLElement
  const rect = trigger.getBoundingClientRect()
  menuTrigger.value = trigger
  menu.value = { x: rect.right - 196, y: rect.bottom + 6 }
}

function startRename(): void {
  closeMenu(false)
  renaming.value = true
}

function saveName(name: string): void {
  if (!playlist.value) return
  renaming.value = false
  if (!library.renamePlaylist(playlist.value.id, name)) return
  ui.showToast(t('Renamed to “{name}”', { name: name.trim() }))
}

function deletePlaylist(): void {
  const target = playlist.value
  closeMenu(false)
  if (!target) return
  library.deletePlaylist(target.id)
  ui.showToast(t('Deleted “{name}”', { name: target.name }))
  void router.push('/')
}

const loadingTracks = computed(() =>
  playlist.value ? Boolean(library.trackLoading[playlist.value.id]) : false,
)

/* Filter and sort live with this view only, so every playlist opens clean. */
const query = ref('')
// The input updates at once; the list rebuilds after a short pause.
const filterQuery = useDeferredValue(query)
const sortKey = ref<SortKey>('default')
const ascending = ref(true)

const visible = computed(() =>
  orderTracks(playlist.value?.tracks ?? [], filterQuery.value, sortKey.value, ascending.value),
)
const visibleTracks = computed(() => visible.value.map((row) => row.track))
/** Unsorted lists keep the playlist position; sorted ones count their own rows. */
const positionNumbers = computed(() =>
  sortKey.value === 'default' ? visible.value.map((row) => row.position) : undefined,
)

watchEffect(() => {
  if (auth.isSignedIn && playlist.value && !playlist.value.tracksLoaded) {
    void library.ensureTracks(playlist.value)
  }
})

function playAt(index: number): void {
  const row = visible.value[index]
  if (!playlist.value || !row) return
  void player.playPlaylist(playlist.value, row.position)
}

function resetView(): void {
  query.value = ''
  sortKey.value = 'default'
  ascending.value = true
}
</script>

<template>
  <section v-if="playlist" class="playlist view">
    <div class="playlist__topbar">
      <button class="back" type="button" :aria-label="t('Back')" @click="router.back()">
        <ArrowLeft :size="16" :stroke-width="1.9" />
      </button>
      <InlineNameInput
        v-if="renaming"
        class="playlist__rename"
        :value="playlist.name"
        :label="t('Playlist name')"
        @save="saveName"
        @cancel="renaming = false"
      />
      <span v-else class="playlist__crumb u-clip">{{ playlist.badge }}</span>
      <template v-if="editable && !renaming">
        <span class="playlist__note">{{ t('Saved on this device only') }}</span>
        <button
          class="playlist__menu"
          type="button"
          :aria-label="t('Playlist options')"
          :title="t('Playlist options')"
          aria-haspopup="menu"
          :aria-expanded="Boolean(menu)"
          @click="toggleMenu"
        >
          <EllipsisVertical :size="15" :stroke-width="2" />
        </button>
      </template>
    </div>

    <PlaylistHero :playlist="playlist" :loading="loadingTracks" />

    <div class="playlist__tracks">
      <p v-if="loadingTracks && !playlist.tracks.length" class="playlist__status">
        {{ t('Loading tracks…') }}
      </p>
      <p v-else-if="!playlist.tracks.length" class="playlist__status">
        {{ auth.isSignedIn ? t('This playlist has no tracks.') : t('Sign in to load this playlist.') }}
      </p>
      <template v-else>
        <TrackToolbar
          v-model:query="query"
          v-model:sortKey="sortKey"
          v-model:ascending="ascending"
          :shown="visible.length"
          :total="playlist.tracks.length"
          @reset="resetView"
        />
        <p v-if="!visible.length" class="playlist__status">
          {{ t('No tracks match “{query}”.', { query: query.trim() }) }}
        </p>
        <TrackList
          v-else
          :tracks="visibleTracks"
          :positions="positionNumbers"
          :playlist="playlist"
          @play="playAt"
        />
      </template>
    </div>
  </section>

  <PlaylistMenu
    :playlist="menu ? (playlist ?? null) : null"
    :x="menu?.x ?? 0"
    :y="menu?.y ?? 0"
    :trigger="menuTrigger"
    @rename="startRename"
    @delete="deletePlaylist"
    @close="closeMenu"
  />

  <section v-if="!playlist" class="missing view">
    <h1>{{ t('Playlist not found') }}</h1>
    <button type="button" class="missing__link" @click="router.push('/')">
      {{ t('Back to Home') }}
    </button>
  </section>
</template>

<style scoped>
.playlist {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}

.playlist__topbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 18px 40px 0;
}

.back {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--flux-hairline);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease;
}

.back:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.1);
}

.playlist__crumb {
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--flux-text-dim);
}

.playlist__rename {
  width: 240px;
}

.playlist__note {
  margin-left: auto;
  font-size: 10.5px;
  color: var(--flux-text-dim);
}

.playlist__menu {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--flux-hairline);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease;
}

.playlist__menu:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.1);
}

.playlist__menu:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.playlist__tracks {
  padding: 18px 28px 44px;
}

.playlist__status {
  padding: 10px 12px;
  font-size: 12.5px;
  color: var(--flux-text-dim);
}

.missing {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 60px 40px;
}

.missing h1 {
  font-size: 24px;
}

.missing__link {
  align-self: flex-start;
  font-size: 13px;
  color: var(--flux-accent);
}
</style>
