<script setup lang="ts">
import { Disc3, Play } from 'lucide-vue-next'
import { computed } from 'vue'

import EqualizerBars from './EqualizerBars.vue'
import type { Track } from '@/types'
import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'
import { resizeArtworkUrl } from '@/utils/artwork'
import { formatDuration } from '@/utils/format'

const props = defineProps<{
  tracks: Track[]
  showAlbum?: boolean
  /** Playlist position per row (zero-based); omitted rows count 1, 2, 3… */
  positions?: number[]
}>()

const emit = defineEmits<{ play: [index: number] }>()

const player = usePlayerStore()
const settings = useSettingsStore()

const activeId = computed(() => player.currentTrack?.id ?? null)

function isActive(track: Track): boolean {
  return activeId.value === track.id
}

function onPlay(index: number): void {
  emit('play', index)
}
</script>

<template>
  <div class="tracks" :class="{ 'tracks--compact': showAlbum === false }">
    <!-- Column labels are visual only: each row names its own track and album. -->
    <div class="tracks__head" aria-hidden="true">
      <span class="col-index">#</span>
      <span class="col-title">Title</span>
      <span v-if="showAlbum !== false" class="col-album">Album</span>
      <span class="col-duration">Duration</span>
    </div>

    <div class="tracks__body" role="list" aria-label="Tracks">
      <div
        v-for="(track, index) in tracks"
        :key="track.id"
        class="track-item"
        role="listitem"
        :style="{ '--i': index }"
      >
        <button
          class="track"
          type="button"
          :class="{ 'track--active': isActive(track) }"
          :aria-label="`Play ${track.title} by ${track.artist}`"
          @click="onPlay(index)"
        >
          <span class="col-index">
            <EqualizerBars
              v-if="isActive(track)"
              class="track__eq"
              :playing="player.isPlaying"
            />
            <span v-else class="track__number">
              {{ String((positions?.[index] ?? index) + 1).padStart(2, '0') }}
            </span>
            <span class="track__play" aria-hidden="true">
              <Play :size="12" fill="currentColor" :stroke-width="0" />
            </span>
          </span>

          <span class="col-title">
            <span
              class="track__art"
              :style="{
                background: `linear-gradient(150deg, hsl(${track.hue} 55% 32%), hsl(${(track.hue + 32) % 360} 60% 14%))`,
              }"
            >
              <Disc3 v-if="!track.artworkUrl" :size="13" :stroke-width="1.5" />
              <img
                v-else
                class="track__img"
                :src="resizeArtworkUrl(track.artworkUrl, settings.coverSize)"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </span>
            <span class="track__text">
              <span class="track__title u-clip">{{ track.title }}</span>
              <span class="track__artist u-clip">{{ track.artist }}</span>
            </span>
          </span>

          <span v-if="showAlbum !== false" class="col-album u-clip">
            {{ track.album }}
          </span>

          <span class="col-duration">
            <span class="track__duration">{{ formatDuration(track.durationMs) }}</span>
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tracks {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tracks__head,
.track {
  display: grid;
  grid-template-columns: 38px minmax(0, 2.3fr) minmax(0, 1.4fr) 66px;
  align-items: center;
  gap: 14px;
}

.tracks--compact .tracks__head,
.tracks--compact .track {
  grid-template-columns: 38px minmax(0, 1fr) 66px;
}

.tracks__head {
  position: sticky;
  top: 0;
  z-index: 2;
  height: 32px;
  padding: 0 12px;
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--flux-text-dim);
  border-bottom: 1px solid var(--flux-hairline);
  background: linear-gradient(to bottom, var(--flux-bg) 72%, transparent);
}

.col-duration {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.tracks__body {
  display: flex;
  flex-direction: column;
  padding-top: 6px;
}

.track {
  position: relative;
  width: 100%;
  height: 54px;
  padding: 0 12px;
  border-radius: 9px;
  text-align: left;
  color: var(--flux-text-muted);
  transition: background 0.16s ease;
  animation: track-in 0.34s var(--flux-ease) both;
  animation-delay: min(calc(var(--i, 0) * 20ms), 300ms);
}

@keyframes track-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.track:hover {
  background: rgba(255, 255, 255, 0.045);
}

.track:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: -2px;
}

.track--active {
  background: rgba(255, 255, 255, 0.06);
}

.track--active .track__title {
  color: var(--flux-dynamic);
}

.col-index {
  position: relative;
  display: grid;
  place-items: center;
  width: 38px;
  height: 100%;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  color: var(--flux-text-dim);
}

.track--active .col-index {
  color: var(--flux-dynamic);
}

.track__number {
  transition: opacity 0.14s ease;
}

.track__eq {
  transition: opacity 0.14s ease;
}

.track__play {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--flux-text);
  opacity: 0;
  transition: opacity 0.14s ease;
}

.track__play:hover {
  transform: scale(1.08);
}

.track:hover .track__number,
.track--active .track__number {
  opacity: 0;
}

.track:hover .track__play,
.track--active .track__play {
  opacity: 1;
}

.track:hover .track__eq {
  opacity: 0;
}

.col-title {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.track__art {
  position: relative;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: 0 0 38px;
  border-radius: 6px;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.5);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
}

.track__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  animation: track-art-in 0.35s ease both;
}

@keyframes track-art-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.track__text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.track__title {
  font-size: 13px;
  font-weight: 550;
  color: var(--flux-text);
  letter-spacing: -0.008em;
}

.track__artist {
  font-size: 11.5px;
  color: var(--flux-text-dim);
}

.col-album {
  font-size: 12px;
  color: var(--flux-text-muted);
}

.track__duration {
  font-size: 11.5px;
  color: var(--flux-text-dim);
}
</style>
