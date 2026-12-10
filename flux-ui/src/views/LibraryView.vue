<script setup lang="ts">
import { useRouter } from 'vue-router'

import AlbumCard from '@/components/AlbumCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { t } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'
import type { Playlist } from '@/types'
import { toCard } from '@/utils/cards'

const auth = useAuthStore()
const library = useLibraryStore()
const player = usePlayerStore()
const router = useRouter()

function open(playlist: Playlist): void {
  void router.push(`/playlist/${playlist.id}`)
}

async function play(playlist: Playlist): Promise<void> {
  await library.ensureTracks(playlist)
  await player.playPlaylist(playlist)
}
</script>

<template>
  <section class="library view">
    <header class="library__head">
      <p class="eyebrow">{{ t('Collection') }}</p>
      <h1 class="library__title">{{ t('Library') }}</h1>
      <p class="library__sub">
        {{
          auth.isSignedIn
            ? t('{count} playlists from Apple Music', { count: library.playlists.length })
            : t('Sign in to load your Apple Music playlists')
        }}
      </p>
    </header>

    <div class="library__toolbar">
      <span class="chip chip--active">{{ t('Playlists') }}</span>
      <span class="chip">{{ t('Albums') }}</span>
      <span class="chip">{{ t('Artists') }}</span>
      <span class="chip">{{ t('Songs') }}</span>
    </div>

    <p v-if="library.loading && !library.playlists.length" class="library__status">
      {{ t('Loading your library…') }}
    </p>

    <p v-else-if="library.error" class="library__status library__status--error">
      {{ library.error }}
    </p>

    <EmptyState
      v-else-if="!library.playlists.length"
      :title="auth.isSignedIn ? t('Your library could not load') : t('No playlists yet')"
      :description="
        library.error ??
        (auth.isSignedIn
          ? t('Create a playlist in Apple Music, then reopen Flux.')
          : t('Your Apple Music playlists appear here after you sign in.'))
      "
      :action-label="auth.isSignedIn ? null : t('Sign in to Apple Music')"
      @sign-in="auth.signIn()"
    />

    <div v-else class="grid">
              <AlbumCard
          v-for="(playlist, position) in library.playlists"
          :key="playlist.id"
          :item="toCard(playlist)"
          :index="position"
        @open="open(playlist)"
        @play="play(playlist)"
      />
    </div>
  </section>
</template>

<style scoped>
.library {
  display: flex;
  flex-direction: column;
  gap: 26px;
  padding: 36px 40px 48px;
  max-width: 1280px;
}

.library__head {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.library__title {
  font-size: 34px;
  letter-spacing: -0.035em;
}

.library__sub {
  font-size: 12.5px;
  color: var(--flux-text-muted);
}

.library__toolbar {
  display: flex;
  gap: 8px;
}

.library__status {
  padding: 8px 2px;
  font-size: 12.5px;
  color: var(--flux-text-dim);
}

.library__status--error {
  color: #ff8d9b;
}

.chip {
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 550;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--flux-hairline);
}

.chip--active {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(255, 255, 255, 0.14);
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
</style>
