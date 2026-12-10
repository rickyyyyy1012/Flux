<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import AlbumCard from '@/components/AlbumCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { t } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'
import type { Playlist } from '@/types'
import { toCard } from '@/utils/cards'
import { greeting, longDate } from '@/utils/format'

const auth = useAuthStore()
const library = useLibraryStore()
const player = usePlayerStore()
const router = useRouter()

const recent = computed(() => library.playlists.slice(0, 4))
const more = computed(() => library.playlists.slice(4, 8))
const hasPlaylists = computed(() => library.playlists.length > 0)

function open(playlist: Playlist): void {
  void router.push(`/playlist/${playlist.id}`)
}

async function play(playlist: Playlist): Promise<void> {
  await library.ensureTracks(playlist)
  await player.playPlaylist(playlist)
}
</script>

<template>
  <section class="home view">
    <header class="home__head">
      <p class="eyebrow">{{ longDate() }}</p>
      <h1 class="home__greeting">
        {{ auth.displayName ? `${greeting()}, ${auth.displayName}` : greeting() }}
      </h1>
      <p class="home__sub">
        {{
          hasPlaylists
            ? t('Your Apple Music library, ready to play.')
            : auth.isSignedIn
              ? t('Signed in. Your library is being prepared.')
              : t('Sign in to load your library.')
        }}
      </p>
    </header>

    <div v-if="library.loading && !hasPlaylists" class="home__status">
      {{ t('Loading your library…') }}
    </div>

    <EmptyState
      v-else-if="!hasPlaylists"
      :title="
        auth.isSignedIn ? t('Your library could not load') : t('Your library is one sign-in away')
      "
      :description="
        library.error ??
        (auth.isSignedIn
          ? t('No playlists were found in this Apple Music account yet.')
          : t(
              'Flux reads your playlists straight from Apple Music. Sign in once and the session is saved.',
            ))
      "
      :action-label="auth.isSignedIn ? null : t('Sign in to Apple Music')"
      @sign-in="auth.signIn()"
    />

    <template v-else>
      <div class="section">
        <div class="row__head">
          <h2>{{ t('Recently added') }}</h2>
          <span class="row__hint">
            {{ t('{count} playlists', { count: library.playlists.length }) }}
          </span>
        </div>
        <div class="grid grid--4">
          <AlbumCard
            v-for="(playlist, position) in recent"
            :key="playlist.id"
            :item="toCard(playlist)"
            :index="position"
            @open="open(playlist)"
            @play="play(playlist)"
          />
        </div>
      </div>

      <div v-if="more.length" class="section">
        <div class="row__head">
          <h2>{{ t('More from your library') }}</h2>
        </div>
        <div class="grid grid--4">
          <AlbumCard
            v-for="(playlist, position) in more"
            :key="playlist.id"
            :item="toCard(playlist)"
            :index="position"
            @open="open(playlist)"
            @play="play(playlist)"
          />
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 38px;
  padding: 36px 40px 48px;
  max-width: 1280px;
}

.home__head {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.home__greeting {
  font-size: 34px;
  letter-spacing: -0.035em;
}

.home__sub {
  font-size: 13px;
  color: var(--flux-text-muted);
}

.home__status {
  font-size: 12.5px;
  color: var(--flux-text-dim);
}

.section {
  display: flex;
  flex-direction: column;
  flex-wrap: nowrap;
  gap: 16px;
}

.row__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
}

.row__head h2 {
  font-size: 17px;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.row__hint {
  font-size: 11px;
  color: var(--flux-text-dim);
}

.grid {
  display: grid;
  gap: 22px;
}

.grid--4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

@media (max-width: 1180px) {
  .grid--4 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .grid--4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .grid--4 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
