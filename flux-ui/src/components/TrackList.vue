<script setup lang="ts">
import { Disc3, EllipsisVertical, Heart, Pause, Play } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import EqualizerBars from './EqualizerBars.vue'
import ExplicitBadge from './ExplicitBadge.vue'
import type { Playlist, Track } from '@/types'
import { t } from '@/i18n'
import { useVirtualRows } from '@/composables/useVirtualRows'
import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'
import { useUiStore } from '@/stores/ui'
import { resizeArtworkUrl } from '@/utils/artwork'
import { formatDuration } from '@/utils/format'

const props = defineProps<{
  tracks: Track[]
  showAlbum?: boolean
  /** Playlist position per row (zero-based); omitted rows count 1, 2, 3… */
  positions?: number[]
  /** Set on a playlist page, so a row can be taken out of that playlist. */
  playlist?: Playlist | null
}>()

const emit = defineEmits<{ play: [index: number] }>()

const player = usePlayerStore()
const settings = useSettingsStore()
const ui = useUiStore()
const library = useLibraryStore()

/** The row menu: the queue, playlist and remove items for one song. */
const menu = ref<{ x: number; y: number; track: Track } | null>(null)
/** "track" shows the actions; "playlists" shows the list to add the song to. */
const menuStage = ref<'track' | 'playlists'>('track')
const menuEl = ref<HTMLElement | null>(null)
let menuTrigger: HTMLElement | null = null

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
  return t(settings.isLiked(track) ? 'Remove like' : 'Like song')
}

/** Put keyboard focus on the first action, so the menu is usable without a mouse. */
function focusMenuFirst(): void {
  void nextTick(() => {
    menuEl.value?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
  })
}

function clampMenu(x: number, y: number, track: Track, trigger: HTMLElement | null = null): void {
  menuStage.value = 'track'
  menuTrigger = trigger
  menu.value = {
    x: Math.max(8, Math.min(x, window.innerWidth - 212)),
    y: Math.max(8, Math.min(y, window.innerHeight - 212)),
    track,
  }
  focusMenuFirst()
}

function openMenu(event: MouseEvent, track: Track): void {
  clampMenu(event.clientX, event.clientY, track, event.currentTarget as HTMLElement)
}

/** The hover button opens or closes the same menu under the row. */
function toggleMenuFromButton(event: MouseEvent, track: Track): void {
  if (menu.value?.track.id === track.id) {
    closeMenu(true)
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  clampMenu(rect.right - 204, rect.bottom + 6, track, event.currentTarget as HTMLElement)
}

function runMenu(mode: 'next' | 'queue'): void {
  const track = menu.value?.track
  closeMenu(true)
  if (!track) return
  if (mode === 'next') {
    player.insertNext(track)
    ui.showToast(t('Play next · {title}', { title: track.title }))
    return
  }
  player.addToQueue(track)
  ui.showToast(t('Added to queue'))
}

function addToPlaylist(target: Playlist): void {
  const track = menu.value?.track
  closeMenu(true)
  if (!track) return
  if (!library.addTrackToPlaylist(target.id, track)) return
  ui.showToast(t('Added to “{name}”', { name: target.name }))
}

/** Only a playlist page offers this, and only for an editable playlist. */
function removeFromPlaylist(): void {
  const track = menu.value?.track
  const playlist = props.playlist
  closeMenu(true)
  if (!track || !playlist) return
  if (!library.removeTrackFromPlaylist(playlist.id, track.id)) return
  ui.showToast(t('Removed from “{name}”', { name: playlist.name }))
}

/** A click anywhere else, Esc or a scroll closes the menu. */
function onPointerDown(event: PointerEvent): void {
  const target = event.target as HTMLElement | null
  // The dots handle their own click; closing here would reopen the menu.
  if (target?.closest('.row-menu') || target?.closest('.track-more')) return
  closeMenu(false)
}

function onEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !menu.value) return
  event.preventDefault()
  closeMenu(true)
}

function onScroll(event: Event): void {
  // The menu may scroll its own playlist list; that must not close it.
  if (menuEl.value && event.target instanceof Node && menuEl.value.contains(event.target)) return
  closeMenu(false)
}

function closeMenu(restoreFocus = false): void {
  if (!menu.value) return
  const trigger = menuTrigger
  menu.value = null
  menuStage.value = 'track'
  if (restoreFocus && trigger?.isConnected) {
    requestAnimationFrame(() => trigger.focus())
  }
}

watch(menuStage, () => {
  if (menu.value) focusMenuFirst()
})

onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onEscape)
  window.addEventListener('scroll', onScroll, true)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onEscape)
  window.removeEventListener('scroll', onScroll, true)
})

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
      <span class="col-title">{{ t('Title') }}</span>
      <span v-if="showAlbum !== false" class="col-album">{{ t('Album') }}</span>
      <span class="col-duration">{{ t('Duration') }}</span>
    </div>

    <div ref="body" class="tracks__body" role="list" :aria-label="t('Tracks')">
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
          :aria-label="t('Play {title} by {artist}', { title: row.track.title, artist: row.track.artist })"
          @click="onPlay(row.index)"
          @contextmenu.prevent="openMenu($event, row.track)"
          @keydown.down.prevent="moveFocus(row.index, 1)"
          @keydown.up.prevent="moveFocus(row.index, -1)"
        >
          <span class="col-index">
            <span v-if="!isActive(row.track)" class="track__number">
              {{ String((positions?.[row.index] ?? row.index) + 1).padStart(2, '0') }}
            </span>
            <span
              v-if="isActive(row.track) && player.isPlaying"
              class="track__marker track__marker--eq"
              aria-hidden="true"
            >
              <EqualizerBars playing />
            </span>
            <span
              v-if="isActive(row.track) && player.isPlaying"
              class="track__marker track__marker--pause"
              aria-hidden="true"
            >
              <Pause :size="12" fill="currentColor" :stroke-width="0" />
            </span>
            <span
              v-if="!isActive(row.track) || !player.isPlaying"
              class="track__marker track__marker--play"
              :class="{ 'track__marker--current': isActive(row.track) }"
              aria-hidden="true"
            >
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
              <span class="track__title">
                <span class="track__name u-clip">{{ row.track.title }}</span>
                <ExplicitBadge v-if="row.track.explicit" />
              </span>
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

        <button
          class="track-more"
          type="button"
          :aria-label="t('More for {title}', { title: row.track.title })"
          :title="t('More')"
          aria-haspopup="menu"
          :aria-expanded="menu?.track.id === row.track.id"
          @click.stop="toggleMenuFromButton($event, row.track)"
        >
          <EllipsisVertical :size="14" :stroke-width="2" />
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

  <Teleport to="body">
    <Transition name="row-menu">
      <div
        v-if="menu"
        ref="menuEl"
        class="row-menu"
        role="menu"
        :style="{ left: `${menu.x}px`, top: `${menu.y}px` }"
      >
      <template v-if="menuStage === 'track'">
        <p class="row-menu__title u-clip">{{ menu.track.title }}</p>
        <button class="row-menu__item" type="button" role="menuitem" @click="runMenu('next')">
          {{ t('Play next') }}
        </button>
        <button class="row-menu__item" type="button" role="menuitem" @click="runMenu('queue')">
          {{ t('Add to queue') }}
        </button>
        <button
          v-if="library.editablePlaylists.length"
          class="row-menu__item"
          type="button"
          role="menuitem"
          @click="menuStage = 'playlists'"
        >
          {{ t('Add to playlist…') }}
        </button>
        <button
          v-if="playlist && library.isEditable(playlist)"
          class="row-menu__item row-menu__item--remove"
          type="button"
          role="menuitem"
          @click="removeFromPlaylist"
        >
          {{ t('Remove from this playlist') }}
        </button>
      </template>

      <template v-else>
        <p class="row-menu__title">{{ t('Add to playlist') }}</p>
        <button
          v-for="target in library.editablePlaylists"
          :key="target.id"
          class="row-menu__item u-clip"
          type="button"
          role="menuitem"
          @click="addToPlaylist(target)"
        >
          {{ target.name }}
        </button>
        <button class="row-menu__item row-menu__item--back" type="button" role="menuitem" @click="menuStage = 'track'">
          {{ t('Back') }}
        </button>
        </template>
      </div>
    </Transition>
  </Teleport>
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
  /* The right padding leaves room for the two row buttons, as each row does. */
  padding: 0 78px 0 12px;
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

/* The same sit in the free space, so no nested buttons are needed. */
.track-more,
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

.track-more {
  right: 38px;
}

.track-item:hover .track-like,
.track-item:hover .track-more,
.track-item:focus-within .track-more,
.track-like--on {
  opacity: 1;
}

.track-more:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.08);
}

.track-more:focus-visible {
  opacity: 1;
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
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
  padding: 0 78px 0 12px;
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

.track__marker {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  transition: opacity 0.14s ease;
}

.track__marker--eq {
  opacity: 1;
}

.track__marker--play {
  color: var(--flux-text);
  opacity: 0;
}

/* A paused current row keeps its triangle, so play is always available. */
.track__marker--current {
  opacity: 1;
}

.track__marker--pause {
  color: var(--flux-text);
  opacity: 0;
}

.track:hover .track__number {
  opacity: 0;
}

.track:hover .track__marker--play {
  opacity: 1;
}

/* On the current row, hover swaps the bars for pause, never both. */
.track:hover .track__marker--eq {
  opacity: 0;
}

.track:hover .track__marker--pause {
  opacity: 1;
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
  display: flex;
  align-items: center;
  min-width: 0;
  font-size: 13px;
  font-weight: 550;
  color: var(--flux-text);
  letter-spacing: -0.008em;
}

.track__name {
  min-width: 0;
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

/* Row menu, drawn on top of everything at the pointer. */
.row-menu {
  position: fixed;
  z-index: 70;
  width: 204px;
  max-height: 320px;
  overflow-y: auto;
  padding: 4px;
  border-radius: 10px;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 22px 50px -26px rgba(0, 0, 0, 0.95);
  transform-origin: top right;
}

.row-menu-enter-active,
.row-menu-leave-active {
  transition:
    opacity 140ms ease,
    transform 140ms cubic-bezier(0.2, 0.7, 0.2, 1);
}

.row-menu-enter-from,
.row-menu-leave-to {
  opacity: 0;
  transform: scale(0.94);
}

@media (prefers-reduced-motion: reduce) {
  .row-menu-enter-active,
  .row-menu-leave-active {
    transition: none;
  }
}

.row-menu__title {
  padding: 5px 8px 4px;
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--flux-text-dim);
}

.row-menu__item {
  display: block;
  width: 100%;
  padding: 7px 8px;
  border-radius: 7px;
  text-align: left;
  font-size: 12px;
  color: var(--flux-text);
}

.row-menu__item:hover {
  background: rgba(255, 255, 255, 0.08);
}

.row-menu__item--remove {
  color: #ff9aa6;
}

.row-menu__item--back {
  color: var(--flux-text-dim);
  border-top: 1px solid var(--flux-hairline);
  border-radius: 0 0 7px 7px;
}

.row-menu__item:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: -2px;
}
</style>
