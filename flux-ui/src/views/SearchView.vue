<script setup lang="ts">
import { Search, X } from 'lucide-vue-next'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AlbumCard from '@/components/AlbumCard.vue'
import ExplicitBadge from '@/components/ExplicitBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import { t } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'
import type { Playlist, Track } from '@/types'
import { resizeArtworkUrl } from '@/utils/artwork'
import { toCard } from '@/utils/cards'

const auth = useAuthStore()
const library = useLibraryStore()
const player = usePlayerStore()
const settings = useSettingsStore()
const router = useRouter()
const route = useRoute()

// The Ctrl+K box opens this page with ?q= for an artist or an album.
const initialQuery = typeof route.query.q === 'string' ? route.query.q : ''
const query = ref(initialQuery)
let debounce: number | undefined

if (initialQuery.trim()) void library.search(initialQuery)

const trimmed = computed(() => query.value.trim())
const hasResults = computed(
  () => library.searchResults.playlists.length > 0 || library.searchResults.tracks.length > 0,
)
const browse = computed(() => library.playlists.slice(0, 8))

watch(query, (value) => {
  window.clearTimeout(debounce)
  if (!value.trim()) {
    library.clearSearch()
    return
  }
  debounce = window.setTimeout(() => void library.search(value), 320)
})

onBeforeUnmount(() => window.clearTimeout(debounce))

function clear(): void {
  query.value = ''
  library.clearSearch()
}

function open(playlist: Playlist): void {
  library.remember(playlist)
  void router.push(`/playlist/${playlist.id}`)
}

async function playPlaylist(playlist: Playlist): Promise<void> {
  await library.ensureTracks(playlist)
  await player.playPlaylist(playlist)
}

function playTrack(track: Track): void {
  void player.playTrack(track)
}
</script>

<template>
  <section class="search view">
    <header class="search__head">
      <p class="eyebrow">{{ t('Search') }}</p>
      <h1 class="search__title">{{ t('Find your next listen') }}</h1>

      <label class="field">
        <Search :size="17" :stroke-width="1.9" class="field__icon" />
        <input
          v-model="query"
          type="search"
          :placeholder="t('Songs, playlists')"
          autocomplete="off"
          spellcheck="false"
          :aria-label="t('Search Apple Music')"
        />
        <button
          v-if="query"
          class="field__clear"
          type="button"
          :aria-label="t('Clear search')"
          @click="clear"
        >
          <X :size="14" :stroke-width="2" />
        </button>
      </label>
    </header>

    <template v-if="!trimmed">
      <div v-if="browse.length" class="section">
        <h2 class="row__head">{{ t('Browse your library') }}</h2>
        <div class="grid">
          <AlbumCard
            v-for="(playlist, position) in browse"
            :key="playlist.id"
            :item="toCard(playlist)"
            :index="position"
            @open="open(playlist)"
            @play="playPlaylist(playlist)"
          />
        </div>
      </div>

      <EmptyState
        v-else
        :title="t('Search Apple Music')"
        :description="t('Sign in to search the catalogue and your own playlists.')"
        @sign-in="auth.signIn()"
      />
    </template>

    <template v-else>
      <p v-if="library.searching" class="search__count">{{ t('Searching…') }}</p>
      <p v-else-if="library.searchError" class="search__count">{{ library.searchError }}</p>
      <p v-else class="search__count">
        {{ hasResults ? t('Top results') : t('No matches for “{query}”', { query }) }}
      </p>

      <div v-if="library.searchResults.playlists.length" class="block">
        <h2 class="row__head">{{ t('Playlists') }}</h2>
        <div class="grid">
          <AlbumCard
            v-for="(playlist, position) in library.searchResults.playlists"
            :key="playlist.id"
            :item="toCard(playlist)"
            :index="position"
            @open="open(playlist)"
            @play="playPlaylist(playlist)"
          />
        </div>
      </div>

      <div v-if="library.searchResults.tracks.length" class="block">
        <h2 class="row__head">{{ t('Songs') }}</h2>
        <div class="hits">
          <button
            v-for="track in library.searchResults.tracks"
            :key="track.id"
            class="hit"
            type="button"
            @click="playTrack(track)"
          >
            <span
              class="hit__art"
              :style="{
                background: `linear-gradient(150deg, hsl(${track.hue} 55% 34%), hsl(${(track.hue + 34) % 360} 58% 14%))`,
              }"
            >
              <img
                v-if="track.artworkUrl"
                class="hit__img"
                :src="resizeArtworkUrl(track.artworkUrl, settings.coverSize)"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </span>
            <span class="hit__text">
              <span class="hit__title">
                <span class="hit__name u-clip">{{ track.title }}</span>
                <ExplicitBadge v-if="track.explicit" />
              </span>
              <span class="hit__sub u-clip">{{ track.artist }} · {{ track.album }}</span>
            </span>
          </button>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.search {
  display: flex;
  flex-direction: column;
  gap: 30px;
  padding: 36px 40px 48px;
  max-width: 1280px;
}

.search__head {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.search__title {
  font-size: 30px;
  letter-spacing: -0.03em;
}

.field {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 44px;
  margin-top: 10px;
  padding: 0 14px;
  border-radius: 11px;
  background: var(--flux-card);
  border: 1px solid var(--flux-hairline);
  transition:
    border-color var(--motion-base) ease,
    box-shadow var(--motion-base) ease;
}

.field:focus-within {
  border-color: rgba(255, 255, 255, 0.18);
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.04);
}

.field__icon {
  color: var(--flux-text-dim);
  flex: 0 0 auto;
}

.field input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--flux-text);
  font-family: inherit;
  font-size: 13.5px;
  letter-spacing: -0.005em;
}

.field input::placeholder {
  color: var(--flux-text-dim);
}

.field input::-webkit-search-cancel-button {
  display: none;
}

.field__clear {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.08);
}

.search__count {
  font-size: 11.5px;
  color: var(--flux-text-dim);
}

.block,
.section {
  display: flex;
  flex-direction: column;
  flex-wrap: nowrap;
  gap: 14px;
}

.row__head {
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 22px;
}

@media (max-width: 1180px) {
  .grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.hits {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.hit {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border-radius: 9px;
  text-align: left;
  transition: background var(--motion-quick) ease;
}

.hit:hover {
  background: rgba(255, 255, 255, 0.045);
}

.hit__art {
  position: relative;
  width: 38px;
  height: 38px;
  flex: 0 0 38px;
  border-radius: 6px;
  overflow: hidden;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
}

.hit__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  animation: hit-in var(--motion-quick) var(--flux-ease) both;
}

@keyframes hit-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.hit__text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.hit__title {
  display: flex;
  align-items: center;
  min-width: 0;
  font-size: 13px;
  font-weight: 550;
}

.hit__name {
  min-width: 0;
}

.hit__sub {
  font-size: 11.5px;
  color: var(--flux-text-dim);
}
</style>
