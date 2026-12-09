<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
import { computed, watchEffect } from 'vue'
import { useRouter } from 'vue-router'

import PlaylistHero from '@/components/PlaylistHero.vue'
import TrackList from '@/components/TrackList.vue'
import { useAuthStore } from '@/stores/auth'
import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'

const props = defineProps<{ id: string }>()

const auth = useAuthStore()
const library = useLibraryStore()
const player = usePlayerStore()
const router = useRouter()

const playlist = computed(() => library.playlistById(props.id))
const loadingTracks = computed(() =>
  playlist.value ? Boolean(library.trackLoading[playlist.value.id]) : false,
)

watchEffect(() => {
  if (auth.isSignedIn && playlist.value && !playlist.value.tracksLoaded) {
    void library.ensureTracks(playlist.value)
  }
})

function playAt(index: number): void {
  if (!playlist.value) return
  void player.playPlaylist(playlist.value, index)
}
</script>

<template>
  <section v-if="playlist" class="playlist view">
    <div class="playlist__topbar">
      <button class="back" type="button" aria-label="Back" @click="router.back()">
        <ArrowLeft :size="16" :stroke-width="1.9" />
      </button>
      <span class="playlist__crumb u-clip">{{ playlist.badge }}</span>
    </div>

    <PlaylistHero :playlist="playlist" :loading="loadingTracks" />

    <div class="playlist__tracks">
      <p v-if="loadingTracks && !playlist.tracks.length" class="playlist__status">
        Loading tracks…
      </p>
      <p v-else-if="!playlist.tracks.length" class="playlist__status">
        {{ auth.isSignedIn ? 'This playlist has no tracks.' : 'Sign in to load this playlist.' }}
      </p>
      <TrackList v-else :tracks="playlist.tracks" @play="playAt" />
    </div>
  </section>

  <section v-else class="missing view">
    <h1>Playlist not found</h1>
    <button type="button" class="missing__link" @click="router.push('/')">Back to Home</button>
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
    color 0.16s ease,
    background 0.16s ease;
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
