<script setup lang="ts">
import { Disc3, Heart, Play } from 'lucide-vue-next'
import { computed, nextTick, ref } from 'vue'

import EqualizerBars from './EqualizerBars.vue'
import type { Track } from '@/types'
import { useVirtualRows } from '@/composables/useVirtualRows'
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

/** Above this many rows the list only draws what is on screen. */
const VIRTUAL_THRESHOLD = 60
/** Must match `.track` height in the style block below. */
const ROW_HEIGHT = 54

const body = ref<HTMLElement | null>(null)

const count = computed(() => props.tracks.length)
const virtual = computed(() => count.value > VIRTUAL_THRESHOLD)

const list = useVirtualRows({
  target: body,
  count,
  rowHeight: ROW_HEIGHT,
  overscan: 6,
  enabled: virtual,
})

const activeId = computed(() => player.currentTrack?.id ?? null)

const rowEntries = computed(() => {
  const from = virtual.value ? list.start.value : 0
  const to = virtual.value ? list.end.value : count.value
  const rows: { index: number; track: Track }[] = []
  for (let index = from; index < to; index += 1) {
    const track = props.tracks[index]
    if (track) rows.push({ index, track })
  }
  return rows
})

function isActive(track: Track): boolean {
  return activeId.value === track.id
}

function likeLabel(track: Track): string {
  return settings.isLiked(track) ? 'Remove like' : 'Like song'
}

function onPlay(index: number): void {
  emit('play', index)
}

/** Up and Down walk the rows, also across the edge of the drawn window. */
async function moveFocus(index: number, step: number): Promise<void> {
  const next = index + step
  if (next < 0 || next >= count.value) return
  if (virtual.value) list.scrollToIndex(next)
  await nextTick()
  const row = document.querySelector<HTMLElement>(`[data-track-index="${next}"]`)
  row?.focus()
  if (!virtual.value) row?.scrollIntoView({ block: 'nearest' })
}
</script>

<template>
  <div
    class="tracks"
    :class="{ 'tracks--compact': showAlbum === false, 'tracks--virtual': virtual }"
  >
    <!-- Column labels are visual only: each row names its own track and album. -->
    <div class="tracks__head" aria-hidden="true">
      <span class="col-index">#</span>
      <span class="col-title">Title</span>
      <span v-if="showAlbum !== false" class="col-album">Album</span>
      <span class="col-duration">Duration</span>
    </div>

    <div ref="body" class="tracks__body" role="list" aria-label="Tracks">
      <div
        v-if="virtual && list.topPad.value"
        class="tracks__spacer"
        :style="{ height: `${list.topPad.value}px` }"
        aria-hidden="true"
      />

      <div
        v-for="row in rowEntries"
        :key="`${row.index}:${row.track.id}`"
        class="track-item"
        role="listitem"
        :style="{ '--i': virtual ? row.index - list.start.value : row.index }"
      >
        <button
          class="track"
          type="button"
          :class="{ 'track--active': isActive(row.track) }"
          :data-track-index="row.index"
          :aria-posinset="row.index + 1"
          :aria-setsize="count"
          :aria-label="`Play ${row.track.title} by ${row.track.artist}`"
          @click="onPlay(row.index)"
          @keydown.down.prevent="moveFocus(row.index, 1)"
          @keydown.up.prevent="moveFocus(row.index, -1)"
        >
          <span class="col-index">
            <EqualizerBars
              v-if="isActive(row.track)"
              class="track__eq"
              :playing="player.isPlaying"
            />
            <span v-else class="track__number">
              {{ String((positions?.[row.index] ?? row.index) + 1).padStart(2, '0') }}
            </span>
            <span class="track__play" aria-hidden="true">
              <Play :size="12" fill="currentColor" :stroke-width="0" />
            </span>
          </span>

          <span class="col-title">
            <span
              class="track__art"
              :style="{
                background: `linear-gradient(150deg, hsl(${row.track.hue} 55% 32%), hsl(${(row.track.hue + 32) % 360} 60% 14%))`,
              }"
            >
              <Disc3 v-if="!row.track.artworkUrl" :size="13" :stroke-width="1.5" />
              <img
                v-else
                class="track__img"
                :src="resizeArtworkUrl(row.track.artworkUrl, settings.coverSize)"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </span>
            <span class="track__text">
              <span class="track__title u-clip">{{ row.track.title }}</span>
              <span class="track__artist u-clip">{{ row.track.artist }}</span>
            </span>
          </span>

          <span v-if="showAlbum !== false" class="col-album u-clip">
            {{ row.track.album }}
          </span>

          <span class="col-duration">
            <span class="track__duration">{{ formatDuration(row.track.durationMs) }}</span>
          </span>
        </button>

        <!-- Its own button, so the row button keeps valid markup. -->
        <button
          class="track-like"
          :class="{ 'track-like--on': settings.isLiked(row.track) }"
          type="button"
          :aria-label="likeLabel(row.track)"
          :aria-pressed="settings.isLiked(row.track)"
          :title="likeLabel(row.track)"
          @click="settings.toggleLike(row.track)"
        >
          <Heart
            :size="13"
            :stroke-width="2"
            :fill="settings.isLiked(row.track) ? 'currentColor' : 'none'"
          />
        </button>
      </div>

      <div
        v-if="virtual && list.bottomPad.value"
        class="tracks__spacer"
        :style="{ height: `${list.bottomPad.value}px` }"
        aria-hidden="true"
      />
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
  /* The right padding leaves room for the heart, as each row does. */
  padding: 0 46px 0 12px;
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

/* Fixed height, so the spacers can stand in for the rows that are not drawn. */
.track-item {
  position: relative;
  height: 54px;
  flex: 0 0 54px;
}

/* Sits in the space the row leaves free, so no nested buttons are needed. */
.track-like {
  position: absolute;
  right: 10px;
  top: 50%;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  color: var(--flux-text-dim);
  opacity: 0;
  transform: translateY(-50%);
  transition:
    opacity 0.16s ease,
    color 0.16s ease,
    background 0.16s ease;
}

.track-item:hover .track-like,
.track-item:focus-within .track-like,
.track-like--on {
  opacity: 1;
}

.track-like:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.08);
}

.track-like--on {
  color: var(--flux-accent);
}

.track-like:focus-visible {
  opacity: 1;
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.track {
  position: relative;
  width: 100%;
  height: 54px;
  padding: 0 46px 0 12px;
  border-radius: 9px;
  text-align: left;
  color: var(--flux-text-muted);
  transition: background 0.16s ease;
  animation: track-in 0.34s var(--flux-ease) both;
  animation-delay: min(calc(var(--i, 0) * 20ms), 300ms);
}

/* Scrolling repaints rows; a fade on each new row would look like a flicker. */
.tracks--virtual .track {
  animation: none;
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
