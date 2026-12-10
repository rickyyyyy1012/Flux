<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { useSettingsStore } from '@/stores/settings'
import { resizeArtworkUrl } from '@/utils/artwork'

const settings = useSettingsStore()
const props = withDefaults(
  defineProps<{
    title: string
    hue?: number
    artworkUrl?: string
    radius?: number
  }>(),
  { hue: 348, radius: 12 },
)

const loaded = ref(false)

const sourceUrl = computed(() => resizeArtworkUrl(props.artworkUrl, settings.coverSize))

watch(
  sourceUrl,
  () => {
    loaded.value = false
  },
)

const monogram = computed(() =>
  props.title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join(''),
)

const fallbackStyle = computed(() => {
  const hue = props.hue
  return {
    backgroundImage: [
      `radial-gradient(120% 120% at 12% 6%, hsl(${hue} 62% 32% / 0.95) 0%, transparent 58%)`,
      `radial-gradient(110% 110% at 88% 92%, hsl(${(hue + 42) % 360} 78% 46% / 0.85) 0%, transparent 55%)`,
      `linear-gradient(155deg, hsl(${(hue + 8) % 360} 34% 17%) 0%, hsl(${(hue + 28) % 360} 46% 9%) 100%)`,
    ].join(', '),
  }
})
</script>

<template>
  <div
    class="cover"
    :class="{ 'cover--art': Boolean(sourceUrl) }"
    :style="{ ...fallbackStyle, borderRadius: `${radius}px` }"
    :aria-label="title"
    role="img"
  >
    <img
      v-if="sourceUrl"
      class="cover__img"
      :class="{ 'cover__img--loaded': loaded }"
      :src="sourceUrl"
      alt=""
      loading="lazy"
      decoding="async"
      @load="loaded = true"
    />
    <span v-else class="cover__monogram">{{ monogram }}</span>
    <span class="cover__sheen" aria-hidden="true" />
  </div>
</template>

<style scoped>
.cover {
  position: relative;
  container-type: inline-size;
  aspect-ratio: 1 / 1;
  width: 100%;
  overflow: hidden;
  background-color: #101219;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    0 12px 28px -18px rgba(0, 0, 0, 0.9);
}

.cover__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transform: scale(1.02);
  transition:
    opacity var(--motion-slow) var(--flux-ease),
    transform var(--motion-slow) var(--flux-ease);
}

.cover__img--loaded {
  opacity: 1;
  transform: scale(1);
}

.cover__monogram {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 34cqw;
  font-weight: 700;
  letter-spacing: -0.06em;
  color: rgba(255, 255, 255, 0.14);
  text-shadow: 0 2px 24px rgba(0, 0, 0, 0.35);
}

.cover__sheen {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(200deg, rgba(255, 255, 255, 0.14) 0%, transparent 34%),
    radial-gradient(80% 60% at 50% 120%, rgba(0, 0, 0, 0.45) 0%, transparent 70%);
  pointer-events: none;
}
</style>
