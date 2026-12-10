<script setup lang="ts">
import { Play, Shuffle } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'

import CoverArt from './CoverArt.vue'
import type { Playlist } from '@/types'
import { t } from '@/i18n'
import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'
import { extractDominantColor } from '@/utils/colorExtractor'
import { formatLongDuration } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    playlist: Playlist
    loading?: boolean
  }>(),
  { loading: false },
)

const player = usePlayerStore()
const library = useLibraryStore()
const settings = useSettingsStore()

/** RGB channels of the real cover colour; the rose default matches the brand. */
const heroRgb = ref('250 45 72')

watch(
  () => [props.playlist.artworkUrl, props.playlist.hue, settings.dynamicGlow] as const,
  async ([artworkUrl, hue, dynamic]) => {
    if (!dynamic || !artworkUrl) {
      // Hashed hue stays available when extraction is off or has no image.
      heroRgb.value = hueToRgb(String(hue))
      return
    }
    const sampled = await extractDominantColor(artworkUrl)
    heroRgb.value = sampled ? `${sampled.r} ${sampled.g} ${sampled.b}` : hueToRgb(String(hue))
  },
  { immediate: true },
)

/** Cheap hsl(h 55% 45%) → "r g b" conversion for the fallback glow. */
function hueToRgb(hue: string): string {
  const h = Number(hue) || 0
  const s = 0.62
  const l = 0.46
  const c = (1 - Math.abs(2 * l - 1)) * s
  const hp = h / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  const [r, g, b] =
    hp < 1
      ? [c, x, 0]
      : hp < 2
        ? [x, c, 0]
        : hp < 3
          ? [0, c, x]
          : hp < 4
            ? [0, x, c]
            : hp < 5
              ? [x, 0, c]
              : [c, 0, x]
  const m = l - c / 2
  return `${Math.round((r + m) * 255)} ${Math.round((g + m) * 255)} ${Math.round((b + m) * 255)}`
}

const isThisPlaying = computed(
  () => player.isPlaying && player.sourceName === props.playlist.name,
)

const totalMs = computed(() => props.playlist.tracks.reduce((sum, track) => sum + track.durationMs, 0))

const canPlay = computed(
  () => player.canPlay && props.playlist.tracks.length > 0 && Boolean(props.playlist.appleId),
)

const metaLine = computed(() => {
  const parts: string[] = ['Apple Music']
  if (props.playlist.trackCount > 0)
    parts.push(t('{count} songs', { count: props.playlist.trackCount }))
  if (totalMs.value > 0) parts.push(formatLongDuration(totalMs.value))
  return parts
})

function playAll(): void {
  if (!props.playlist.tracks.length && props.playlist.appleId) {
    // First click may happen before the track pages finish loading.
    void library.ensureTracks(props.playlist).then(() => player.playPlaylist(props.playlist, 0))
    return
  }
  void player.playPlaylist(props.playlist, 0)
}

function shuffle(): void {
  if (!props.playlist.tracks.length) return
  void player.playPlaylist(props.playlist, 0, true)
}
</script>

<template>
  <header class="hero" :style="{ '--hero-hue': playlist.hue, '--hero-rgb': heroRgb }">
    <div class="ambient-wash" aria-hidden="true" />
    <div class="hero__inner">
      <div class="hero__art">
        <CoverArt
          :title="playlist.name"
          :hue="playlist.hue"
          :artwork-url="playlist.artworkUrl"
          :radius="16"
        />
      </div>

      <div class="hero__copy">
        <span class="hero__badge">{{ playlist.badge }}</span>
        <h1 class="hero__title">{{ playlist.name }}</h1>
        <p v-if="playlist.description" class="hero__description">{{ playlist.description }}</p>
        <div class="hero__meta">
          <template v-for="(part, index) in metaLine" :key="part">
            <span v-if="index > 0" class="hero__dot" aria-hidden="true" />
            <span>{{ part }}</span>
          </template>
        </div>

        <div class="hero__actions">
          <button class="btn btn--primary" type="button" :disabled="loading || !canPlay" @click="playAll">
            <Play :size="15" fill="currentColor" :stroke-width="0" />
            <span>{{ isThisPlaying ? t('Playing') : loading ? t('Loading') : t('Play All') }}</span>
          </button>
          <button
            class="btn btn--ghost"
            type="button"
            :disabled="loading || !canPlay"
            @click="shuffle"
          >
            <Shuffle :size="15" :stroke-width="1.9" />
            <span>{{ t('Shuffle') }}</span>
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.hero {
  position: relative;
  padding: 34px 40px 28px;
  /* No divider: the ambient wash melts into the page below. */
  border-bottom: 0;
  isolation: isolate;
}

.hero__inner {
  display: flex;
  align-items: flex-end;
  gap: 32px;
  max-width: 1120px;
}

.hero__art {
  width: 184px;
  flex: 0 0 184px;
  border-radius: 16px;
  overflow: hidden;
  box-shadow:
    0 30px 70px -32px rgba(0, 0, 0, 0.95),
    0 0 0 1px rgba(255, 255, 255, 0.08);
}

.hero__copy {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding-bottom: 4px;
}

.hero__badge {
  display: inline-flex;
  align-self: flex-start;
  padding: 4px 8px;
  border-radius: 5px;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.9);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(8px);
}

.hero__title {
  font-size: 52px;
  line-height: 1.02;
  font-weight: 700;
  letter-spacing: -0.04em;
}

.hero__description {
  max-width: 520px;
  font-size: 13px;
  color: var(--flux-text-muted);
}

.hero__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  color: var(--flux-text-dim);
}

.hero__dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.6;
}

.hero__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 20px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.005em;
  transition:
    transform var(--motion-base) var(--flux-ease),
    background var(--motion-base) ease,
    box-shadow var(--motion-base) ease,
    opacity var(--motion-base) ease;
}

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn:active:not(:disabled) {
  transform: scale(0.97);
}

.btn--primary {
  color: #0a0b10;
  background: var(--flux-text);
  box-shadow: 0 12px 30px -16px rgba(255, 255, 255, 0.55);
}

.btn--primary:hover:not(:disabled) {
  background: #fff;
  transform: translateY(-1px);
}

.btn--ghost {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid var(--flux-hairline);
  backdrop-filter: blur(12px);
}

.btn--ghost:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.12);
}

@media (max-width: 900px) {
  .hero {
    padding: 24px;
  }

  .hero__title {
    font-size: 36px;
  }

  .hero__art {
    width: 132px;
    flex-basis: 132px;
  }
}
</style>
