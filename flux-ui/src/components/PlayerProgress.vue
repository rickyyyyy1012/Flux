<script setup lang="ts">
import { computed } from 'vue'

import ScrubBar from './ScrubBar.vue'
import { t } from '@/i18n'
import { usePlayerStore } from '@/stores/player'
import { formatDuration } from '@/utils/format'

const player = usePlayerStore()

const seekMax = computed(() => Math.max(1000, player.durationMs))
const seekValue = computed(() => Math.min(player.positionMs, seekMax.value))

function onScrub(value: number | null): void {
  if (value === null || !player.hasQueue) return
  player.isScrubbing = true
  player.positionMs = value
}

function commitScrub(value: number | null): void {
  if (value === null || !player.hasQueue) return
  player.seekTo(value)
  player.isScrubbing = false
}
</script>

<template>
  <!-- Only this strip re-renders on the position tick. -->
  <div class="scrub">
    <span class="scrub__time">{{ formatDuration(player.positionMs) }}</span>
    <ScrubBar
      class="scrub__slider"
      :model-value="seekValue"
      :max="seekMax"
      :label="t('Track progress')"
      :disabled="!player.hasQueue"
      @input="onScrub"
      @change="commitScrub"
    />
    <span class="scrub__time scrub__time--right">{{ formatDuration(player.durationMs) }}</span>
  </div>
</template>

<style scoped>
.scrub {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.scrub__time {
  width: 36px;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  color: var(--flux-text-dim);
  letter-spacing: 0.01em;
}

.scrub__time--right {
  text-align: right;
}

.scrub__slider {
  flex: 1;
  min-width: 0;
}
</style>
