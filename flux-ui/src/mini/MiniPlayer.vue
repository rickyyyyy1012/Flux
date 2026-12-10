<script setup lang="ts">
import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-vue-next'
import { computed, ref } from 'vue'

import CoverArt from '@/components/CoverArt.vue'
import ScrubBar from '@/components/ScrubBar.vue'
import { t } from '@/i18n'
import { postToHost } from '@/services/ipc'
import { useMiniPlayerStore } from '@/stores/miniPlayer'

/**
 * The thin player. It never plays audio itself: every button and seek goes to
 * the host, which hands it to the main window, and the state comes back the
 * same way. In a plain browser the bridge is missing, so the buttons do nothing.
 */
const mini = useMiniPlayerStore()

const scrubbing = ref(false)
const scrubPosition = ref(0)

const position = computed(() => (scrubbing.value ? scrubPosition.value : mini.positionMs))
const canSeek = computed(() => mini.hasQueue && mini.durationMs > 0)

function command(action: 'toggle' | 'next' | 'previous'): void {
  postToHost('mini:command', { action })
}

function onScrubInput(value: number): void {
  scrubbing.value = true
  scrubPosition.value = value
  mini.setPosition(value)
}

function onScrubChange(value: number): void {
  scrubbing.value = false
  postToHost('mini:command', { action: 'seek', positionMs: Math.round(value) })
}

function openMain(): void {
  postToHost('mini:openMain')
}

function close(): void {
  postToHost('mini:close')
}

function startDrag(): void {
  postToHost('mini:drag')
}
</script>

<template>
  <div class="mini">
    <header class="mini__bar" @pointerdown="startDrag">
      <span class="mini__mark" aria-hidden="true" />
      <span class="mini__brand">Flux</span>
      <button
        class="mini__close"
        type="button"
        :aria-label="t('Close mini player')"
        :title="t('Close mini player')"
        @pointerdown.stop
        @click="close"
      >
        <X :size="12" :stroke-width="2.1" />
      </button>
    </header>

    <div class="mini__main">
      <button
        class="mini__art"
        type="button"
        :aria-label="t('Open Flux')"
        :title="t('Open Flux')"
        @click="openMain"
      >
        <CoverArt
          v-if="mini.hasTrack"
          :title="mini.album || mini.title"
          :hue="mini.hue"
          :artwork-url="mini.artworkUrl"
          :radius="7"
        />
        <span v-else class="mini__art-empty" aria-hidden="true" />
      </button>

      <div
        class="mini__info"
        role="button"
        tabindex="0"
        :title="t('Open Flux')"
        @click="openMain"
        @keydown.enter.prevent="openMain"
        @keydown.space.prevent="openMain"
      >
        <p class="mini__title">{{ mini.title || t('Nothing playing') }}</p>
        <p class="mini__artist">{{ mini.artist || t('Pick a playlist to start') }}</p>
      </div>

      <div class="mini__controls">
        <button
          class="mini__skip"
          type="button"
          :aria-label="t('Previous track')"
          :title="t('Previous track')"
          :disabled="!mini.hasQueue"
          @click="command('previous')"
        >
          <SkipBack :size="14" fill="currentColor" :stroke-width="0" />
        </button>

        <button
          class="mini__play"
          type="button"
          :aria-label="mini.isPlaying ? t('Pause') : t('Play')"
          :title="mini.isPlaying ? t('Pause') : t('Play')"
          :disabled="!mini.hasQueue"
          @click="command('toggle')"
        >
          <Pause v-if="mini.isPlaying" :size="14" fill="currentColor" :stroke-width="0" />
          <Play v-else :size="14" fill="currentColor" stroke-width="0" class="mini__play-icon" />
        </button>

        <button
          class="mini__skip"
          type="button"
          :aria-label="t('Next track')"
          :title="t('Next track')"
          :disabled="!mini.hasQueue"
          @click="command('next')"
        >
          <SkipForward :size="14" fill="currentColor" :stroke-width="0" />
        </button>
      </div>
    </div>

    <div class="mini__progress">
      <ScrubBar
        :model-value="position"
        :max="Math.max(1000, mini.durationMs)"
        :label="t('Track progress')"
        :disabled="!canSeek"
        @input="onScrubInput"
        @change="onScrubChange"
      />
    </div>
  </div>
</template>

<style scoped>
.mini {
  display: grid;
  grid-template-rows: 22px minmax(0, 1fr) 18px;
  height: 100vh;
  height: 100dvh;
  background: var(--flux-bg);
  border: 1px solid var(--flux-hairline);
  overflow: hidden;
}

/* Slim drag bar */
.mini__bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 4px 0 9px;
  cursor: grab;
  background: var(--bg-player);
  border-bottom: 1px solid var(--flux-hairline);
}

.mini__bar:active {
  cursor: grabbing;
}

.mini__mark {
  width: 6px;
  height: 6px;
  flex: 0 0 6px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 8px var(--accent-glow);
}

.mini__brand {
  flex: 1;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--flux-text-dim);
  pointer-events: none;
}

.mini__close {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  border-radius: 5px;
  color: var(--flux-text-dim);
  transition:
    background var(--motion-quick) ease,
    color var(--motion-quick) ease;
}

.mini__close:hover {
  background: rgba(255, 255, 255, 0.09);
  color: var(--flux-text);
}

/* Art, text and controls */
.mini__main {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  padding: 5px 9px 2px;
  min-height: 0;
}

.mini__art {
  display: block;
  width: clamp(36px, 42vh, 54px);
  height: clamp(36px, 42vh, 54px);
  flex: 0 0 auto;
  border-radius: 7px;
  overflow: hidden;
  cursor: pointer;
  transition: transform var(--motion-quick) var(--flux-ease);
}

.mini__art:hover {
  transform: scale(1.03);
}

.mini__art-empty {
  display: block;
  width: 100%;
  height: 100%;
  background: linear-gradient(150deg, #1a1d27, #101219);
  border: 1px solid var(--flux-hairline);
}

.mini__info {
  min-width: 0;
  cursor: pointer;
}

.mini__title {
  overflow: hidden;
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--flux-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini__artist {
  overflow: hidden;
  margin-top: 1px;
  font-size: 10.5px;
  color: var(--flux-text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini__info:hover .mini__title {
  color: var(--accent);
}

.mini__controls {
  display: flex;
  align-items: center;
  gap: 2px;
}

.mini__skip {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  color: var(--flux-text-muted);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease;
}

.mini__skip:hover:not(:disabled) {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.07);
}

.mini__play {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: #0a0b10;
  background: var(--flux-text);
  transition:
    transform var(--motion-quick) var(--flux-ease),
    background var(--motion-quick) ease;
}

.mini__play:hover:not(:disabled) {
  transform: scale(1.06);
  background: #fff;
}

.mini__play-icon {
  margin-left: 1px;
}

.mini__skip:disabled,
.mini__play:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.mini__controls button:focus-visible,
.mini__close:focus-visible,
.mini__art:focus-visible,
.mini__info:focus-visible {
  outline: 1px solid var(--flux-focus);
  outline-offset: 1px;
}

/* Progress */
.mini__progress {
  display: flex;
  align-items: center;
  height: 18px;
  padding: 0 9px;
}

.mini__progress :deep(.bar) {
  flex: 1;
  min-width: 0;
  height: 18px;
}
</style>
