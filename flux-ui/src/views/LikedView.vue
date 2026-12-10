<script setup lang="ts">
import { computed, ref } from 'vue'

import EmptyState from '@/components/EmptyState.vue'
import TrackList from '@/components/TrackList.vue'
import TrackToolbar from '@/components/TrackToolbar.vue'
import { useDeferredValue } from '@/composables/useDeferredValue'
import { t } from '@/i18n'
import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'
import type { Playlist } from '@/types'
import { orderTracks, type SortKey } from '@/utils/trackOrder'

const settings = useSettingsStore()
const player = usePlayerStore()

const query = ref('')
const filterQuery = useDeferredValue(query)
const sortKey = ref<SortKey>('default')
const ascending = ref(true)

const visible = computed(() =>
  orderTracks(settings.likes, filterQuery.value, sortKey.value, ascending.value),
)
const visibleTracks = computed(() => visible.value.map((row) => row.track))
/** Unsorted lists keep the saved order; sorted ones count their own rows. */
const positionNumbers = computed(() =>
  sortKey.value === 'default' ? visible.value.map((row) => row.position) : undefined,
)

/** Playback takes a playlist; the liked songs form one without a page of their own. */
const collection = computed<Playlist>(() => ({
  id: 'liked-songs',
  name: 'Liked Songs',
  description: '',
  badge: 'Library',
  hue: 348,
  trackCount: settings.likes.length,
  tracks: settings.likes,
  tracksLoaded: true,
}))

const countLabel = computed(() =>
  settings.likes.length === 1
    ? t('{count} liked song', { count: settings.likes.length })
    : t('{count} liked songs', { count: settings.likes.length }),
)

function playAt(index: number): void {
  const row = visible.value[index]
  if (!row) return
  void player.playPlaylist(collection.value, row.position)
}

function resetView(): void {
  query.value = ''
  sortKey.value = 'default'
  ascending.value = true
}
</script>

<template>
  <section class="liked view">
    <header class="liked__head">
      <p class="eyebrow">{{ t('Collection') }}</p>
      <h1 class="liked__title">{{ t('Liked Songs') }}</h1>
      <p class="liked__sub">{{ countLabel }} · {{ t('saved in Flux') }}</p>
    </header>

    <EmptyState
      v-if="!settings.likes.length"
      :title="t('No liked songs yet')"
      :description="
        t('Press the heart on a track row or in the player bar. Liked songs appear here.')
      "
      :action-label="null"
    />

    <div v-else class="liked__tracks">
      <TrackToolbar
        v-model:query="query"
        v-model:sortKey="sortKey"
        v-model:ascending="ascending"
        :shown="visible.length"
        :total="settings.likes.length"
        @reset="resetView"
      />
      <p v-if="!visible.length" class="liked__status">
        {{ t('No liked songs match “{query}”.', { query: query.trim() }) }}
      </p>
      <TrackList
        v-else
        :tracks="visibleTracks"
        :positions="positionNumbers"
        @play="playAt"
      />
    </div>
  </section>
</template>

<style scoped>
.liked {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 36px 40px 48px;
  max-width: 1180px;
}

.liked__head {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.liked__title {
  font-size: 34px;
  letter-spacing: -0.035em;
}

.liked__sub {
  font-size: 12.5px;
  color: var(--flux-text-muted);
}

.liked__tracks {
  padding: 0 0 0 0;
}

.liked__status {
  padding: 10px 12px;
  font-size: 12.5px;
  color: var(--flux-text-dim);
}
</style>
