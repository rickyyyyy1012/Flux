<script setup lang="ts">
import { Play } from 'lucide-vue-next'

import CoverArt from './CoverArt.vue'
import { t } from '@/i18n'

interface CardItem {
  id: string
  name: string
  subtitle: string
  hue: number
  artworkUrl?: string
}

const props = withDefaults(defineProps<{ item: CardItem; index?: number }>(), { index: 0 })
const emit = defineEmits<{ play: []; open: [] }>()
</script>

<template>
  <article class="card" :style="{ '--card-hue': props.item.hue, '--i': props.index }">
    <button
      class="card__art"
      type="button"
      :aria-label="t('Open {name}', { name: item.name })"
      @click="emit('open')"
    >
      <CoverArt :title="item.name" :hue="item.hue" :artwork-url="item.artworkUrl" :radius="12" />
      <span class="card__play" role="presentation" @click.stop="emit('play')">
        <Play :size="17" fill="currentColor" :stroke-width="0" />
      </span>
    </button>

    <div class="card__meta">
      <h3 class="card__title u-clip">{{ item.name }}</h3>
      <p class="card__subtitle u-clip">{{ item.subtitle }}</p>
    </div>
  </article>
</template>

<style scoped>
.card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  animation: card-in var(--motion-base) var(--flux-ease) both;
  animation-delay: min(calc(var(--i, 0) * 20ms), 100ms);
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.card__art {
  position: relative;
  display: block;
  width: 100%;
  border-radius: 12px;
  transition:
    transform var(--motion-slow) var(--flux-ease),
    box-shadow var(--motion-slow) var(--flux-ease);
  will-change: transform;
}

.card:hover .card__art,
.card:focus-within .card__art {
  transform: translateY(-5px) scale(1.015);
  box-shadow:
    0 26px 46px -28px hsl(var(--card-hue) 70% 42% / 0.8),
    0 0 0 1px var(--flux-hairline-strong);
}

.card__play {
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--flux-text);
  color: #0a0b10;
  box-shadow: 0 10px 24px -8px rgba(0, 0, 0, 0.9);
  opacity: 0;
  transform: translateY(8px) scale(0.9);
  transition:
    opacity var(--motion-base) var(--flux-ease),
    transform var(--motion-base) var(--flux-ease);
}

.card:hover .card__play,
.card:focus-within .card__play {
  opacity: 1;
  transform: translateY(0) scale(1);
}

.card__play:hover {
  transform: scale(1.07);
  background: var(--flux-accent);
  color: var(--accent-ink);
}

.card__play:active {
  transform: scale(0.96);
}

.card__meta {
  min-width: 0;
}

.card__title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.card__subtitle {
  margin-top: 2px;
  font-size: 12px;
  color: var(--flux-text-muted);
}
</style>
