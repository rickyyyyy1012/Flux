<script setup lang="ts">
import { ChevronDown, ChevronUp, GripVertical, X } from 'lucide-vue-next'
import { computed, nextTick, ref } from 'vue'

import EqualizerBars from './EqualizerBars.vue'
import ExplicitBadge from './ExplicitBadge.vue'
import { t } from '@/i18n'
import { usePlayerStore } from '@/stores/player'
import { useUiStore } from '@/stores/ui'

const player = usePlayerStore()
const ui = useUiStore()

const upcoming = computed(() => player.upcoming)
const countLabel = computed(() =>
  t(upcoming.value.length === 1 ? '{count} song waiting' : '{count} songs waiting', {
    count: upcoming.value.length,
  }),
)

/** Row being dragged, the row it is over, and the row that just moved. */
const dragFrom = ref<number | null>(null)
const dragOver = ref<number | null>(null)
const justMoved = ref<number | null>(null)
let flashTimer = 0

function flash(index: number): void {
  justMoved.value = index
  window.clearTimeout(flashTimer)
  flashTimer = window.setTimeout(() => (justMoved.value = null), 900)
}

function onDragStart(index: number, event: DragEvent): void {
  dragFrom.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    // Some browsers need data before a drag can start.
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function onDragOver(index: number, event: DragEvent): void {
  if (dragFrom.value === null) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  dragOver.value = index
}

function onDrop(index: number, event: DragEvent): void {
  event.preventDefault()
  const from = dragFrom.value
  dragFrom.value = null
  dragOver.value = null
  if (from === null || from === index) return
  player.moveUpcoming(from, index)
  flash(index)
}

function onDragEnd(): void {
  dragFrom.value = null
  dragOver.value = null
}

async function move(index: number, delta: number): Promise<void> {
  const to = index + delta
  if (to < 0 || to >= upcoming.value.length) return
  player.moveUpcoming(index, to)
  flash(to)
  // The row list is redrawn, so put focus back on the moved row's button.
  await nextTick()
  const row = document.querySelector<HTMLElement>(`[data-queue-index="${to}"]`)
  const wanted = row?.querySelector<HTMLElement>(
    delta > 0 ? '[data-move="down"]' : '[data-move="up"]',
  )
  const other = row?.querySelector<HTMLElement>(
    delta > 0 ? '[data-move="up"]' : '[data-move="down"]',
  )
  const target = wanted && !wanted.hasAttribute('disabled') ? wanted : other
  target?.focus()
}
</script>

<template>
  <Transition name="panel">
    <aside v-if="ui.queueOpen" class="queue" :aria-label="t('Queue')">
    <header class="queue__head">
      <span class="queue__title">{{ t('Queue') }}</span>
      <span class="queue__count">{{ countLabel }}</span>
      <button
        class="queue__close"
        type="button"
        :aria-label="t('Close the queue')"
        @click="ui.closeQueue()"
      >
        <X :size="14" :stroke-width="2" />
      </button>
    </header>

    <section class="queue__section">
      <p class="queue__label">{{ t('Now playing') }}</p>
      <div v-if="player.currentTrack" class="queue-row queue-row--now">
        <span class="queue-row__grip" aria-hidden="true">
          <EqualizerBars :playing="player.isPlaying" />
        </span>
        <span class="queue-row__text">
          <span class="queue-row__title">
            <span class="queue-row__name u-clip">{{ player.currentTrack.title }}</span>
            <ExplicitBadge v-if="player.currentTrack.explicit" />
          </span>
          <span class="queue-row__artist u-clip">{{ player.currentTrack.artist }}</span>
        </span>
      </div>
      <p v-else class="queue__hint">{{ t('Nothing playing.') }}</p>
    </section>

    <section class="queue__section queue__section--next">
      <p class="queue__label">{{ t('Next up') }}</p>

      <p v-if="!upcoming.length" class="queue__hint">
        {{ t('Nothing queued. Play something, or use Play next on a song.') }}
      </p>

      <ol v-else class="queue__list">
        <li
          v-for="(track, index) in upcoming"
          :key="`${track.id}:${index}`"
          class="queue-row"
          :class="{
            'queue-row--dragging': dragFrom === index,
            'queue-row--over': dragOver === index && dragFrom !== index,
            'queue-row--moved': justMoved === index,
          }"
          :data-queue-index="index"
          draggable="true"
          @dragstart="onDragStart(index, $event)"
          @dragover="onDragOver(index, $event)"
          @drop="onDrop(index, $event)"
          @dragend="onDragEnd"
        >
          <span class="queue-row__grip" aria-hidden="true">
            <GripVertical :size="13" />
          </span>
          <span class="queue-row__text">
            <span class="queue-row__title">
              <span class="queue-row__name u-clip">{{ track.title }}</span>
              <ExplicitBadge v-if="track.explicit" />
            </span>
            <span class="queue-row__artist u-clip">{{ track.artist }}</span>
          </span>
          <button
            class="queue-row__btn"
            type="button"
            :aria-label="t('Move {title} up', { title: track.title })"
            :disabled="index === 0"
            data-move="up"
            @click="move(index, -1)"
          >
            <ChevronUp :size="13" :stroke-width="2.2" />
          </button>
          <button
            class="queue-row__btn"
            type="button"
            :aria-label="t('Move {title} down', { title: track.title })"
            :disabled="index === upcoming.length - 1"
            data-move="down"
            @click="move(index, 1)"
          >
            <ChevronDown :size="13" :stroke-width="2.2" />
          </button>
          <button
            class="queue-row__btn queue-row__btn--remove"
            type="button"
            :aria-label="t('Remove {title} from the queue', { title: track.title })"
            @click="player.removeUpcoming(index)"
          >
            <X :size="13" :stroke-width="2.2" />
          </button>
        </li>
      </ol>
      </section>
    </aside>
  </Transition>
</template>

<style scoped>
.queue {
  position: fixed;
  right: 16px;
  bottom: calc(var(--flux-player) + 10px);
  z-index: 26;
  display: flex;
  flex-direction: column;
  width: 336px;
  max-height: min(62vh, 540px);
  padding: 10px 10px 12px;
  border-radius: 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 26px 60px -30px rgba(0, 0, 0, 0.95);
  backdrop-filter: blur(26px) saturate(140%);
}

.queue__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 4px 8px;
}

.queue__title {
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--flux-text);
}

.queue__count {
  margin-left: auto;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  color: var(--flux-text-dim);
}

.queue__close {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  color: var(--flux-text-dim);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease;
}

.queue__close:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.08);
}

.queue__section {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px 4px;
}

.queue__section--next {
  min-height: 0;
  flex: 1;
  border-top: 1px solid var(--flux-hairline);
}

.queue__label {
  font-size: 9.5px;
  font-weight: 650;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--flux-text-dim);
}

.queue__hint {
  padding: 4px 2px;
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--flux-text-muted);
}

.queue__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-height: 0;
  overflow-y: auto;
  padding: 1px;
  list-style: none;
}

.queue-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 4px 5px 2px;
  border-radius: 8px;
  border: 1px solid transparent;
  transition:
    background var(--motion-quick) ease,
    border-color var(--motion-quick) ease,
    opacity var(--motion-quick) ease;
}

.queue-row:hover {
  background: rgba(255, 255, 255, 0.05);
}

.queue-row--now {
  background: rgba(255, 255, 255, 0.06);
}

.queue-row--dragging {
  opacity: 0.45;
  border-style: dashed;
  border-color: var(--flux-accent-line);
}

/* The line shows where the row will land. */
.queue-row--over {
  box-shadow: inset 0 2px 0 var(--flux-accent);
}

.queue-row--moved {
  background: var(--accent-soft);
  border-color: var(--flux-accent-line);
}

.queue-row__grip {
  display: grid;
  place-items: center;
  width: 16px;
  flex: 0 0 16px;
  color: var(--flux-text-dim);
  cursor: grab;
}

.queue-row__text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.queue-row__title {
  display: flex;
  align-items: center;
  min-width: 0;
  font-size: 12px;
  font-weight: 550;
  color: var(--flux-text);
}

.queue-row__name {
  min-width: 0;
}

.queue-row__artist {
  font-size: 10.5px;
  color: var(--flux-text-dim);
}

.queue-row__btn {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
  border-radius: 6px;
  color: var(--flux-text-dim);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease,
    opacity var(--motion-quick) ease;
}

.queue-row__btn:hover:not(:disabled) {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.1);
}

.queue-row__btn:disabled {
  opacity: 0.3;
  cursor: default;
}

.queue-row__btn--remove:hover {
  color: #ff9aa6;
}

.queue-row__btn:focus-visible,
.queue__close:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}
</style>
