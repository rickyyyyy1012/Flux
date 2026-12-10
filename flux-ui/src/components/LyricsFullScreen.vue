<script setup lang="ts">
import { Minimize2, X } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import CoverArt from './CoverArt.vue'
import type { LyricLine } from '@/services/lyrics'
import { t } from '@/i18n'
import { useLyricsStore } from '@/stores/lyrics'
import { usePlayerStore } from '@/stores/player'
import { useUiStore } from '@/stores/ui'
import { activeLineIndex } from '@/utils/lrc'

const player = usePlayerStore()
const lyricsStore = useLyricsStore()
const ui = useUiStore()

const body = ref<HTMLElement | null>(null)
const dialog = ref<HTMLElement | null>(null)

const lines = computed(() => lyricsStore.lyrics?.lines ?? [])
const active = computed(() => activeLineIndex(lines.value, player.positionMs))
const track = computed(() => player.currentTrack)

/** The panel already loaded the song; this covers a direct open. */
watch(
  () => track.value?.id,
  () => {
    if (ui.lyricsFull) void lyricsStore.load(track.value)
  },
  { immediate: true },
)

watch(active, (index) => void centerLine(index))

// The words arrive after the view opens, so centre them once they are there.
watch(
  () => lines.value.length,
  () => void centerLine(active.value, false),
)

onMounted(() => {
  void lyricsStore.load(track.value)
  void centerLine(active.value, false)
  // Keys go to this view, not to the page behind it; Tab still reaches the buttons.
  void nextTick(() => dialog.value?.focus({ preventScroll: true }))
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
})

/** Esc closes this view only, so it never reaches the window shortcuts. */
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  ui.closeLyricsFull()
}

/** `smooth` is off for the first paint, so the view never opens at the top. */
async function centerLine(index: number, smooth = true): Promise<void> {
  if (index < 0) return
  await nextTick()
  const box = body.value
  const row = box?.querySelector<HTMLElement>(`[data-lyric-index="${index}"]`)
  if (!box || !row) return
  box.scrollTo({
    top: row.offsetTop - box.clientHeight / 2 + row.offsetHeight / 2,
    behavior: smooth ? 'smooth' : 'auto',
  })
}

function seek(line: LyricLine): void {
  if (line.time === null || !player.hasQueue) return
  player.seekTo(line.time * 1000)
}
</script>

<template>
  <Teleport to="body">
    <section
      ref="dialog"
      class="stage"
      :style="{ '--stage-hue': track?.hue ?? 348 }"
      role="dialog"
      tabindex="-1"
      aria-modal="true"
      :aria-label="t('Lyrics')"
    >
      <!-- The album art and the song sit behind the words as a soft wash. -->
      <div class="stage__wash" aria-hidden="true">
        <div v-if="track" class="stage__art-blur">
          <CoverArt
            :title="track.album"
            :hue="track.hue"
            :artwork-url="track.artworkUrl"
            :radius="0"
          />
        </div>
        <div class="stage__veil" />
      </div>

      <header class="stage__head">
        <div class="stage__song">
          <p class="stage__title u-clip">{{ track?.title ?? t('Nothing playing') }}</p>
          <p class="stage__sub u-clip">
            {{ track ? [track.artist, track.album].filter(Boolean).join(' · ') : t('Pick a song to see its lyrics') }}
          </p>
        </div>
        <button
          class="stage__btn"
          type="button"
          :aria-label="t('Exit full screen')"
          :title="t('Exit full screen')"
          @click="ui.closeLyricsFull()"
        >
          <Minimize2 :size="16" :stroke-width="2" />
        </button>
        <button
          class="stage__btn stage__btn--close"
          type="button"
          :aria-label="t('Close lyrics')"
          :title="t('Close')"
          @click="ui.closeLyrics()"
        >
          <X :size="17" :stroke-width="2" />
        </button>
      </header>

      <div ref="body" class="stage__body" role="list" :aria-label="t('Lyrics')">
        <p v-if="lyricsStore.loading" class="stage__hint">{{ t('Loading lyrics…') }}</p>

        <div v-else-if="!lyricsStore.hasLyrics" class="stage__hint">
          <p class="stage__hint-title">{{ t('No lyrics for this song') }}</p>
          <p class="stage__hint-note">{{ t('Lyrics come from LRCLIB, a free and open lyrics library.') }}</p>
        </div>

        <ol v-else class="stage__list">
          <li v-for="(line, index) in lines" :key="`${index}:${line.text}`" role="listitem">
            <button
              v-if="line.time !== null"
              class="stage__line"
              :class="{ 'stage__line--active': index === active, 'stage__line--past': index < active }"
              type="button"
              :data-lyric-index="index"
              @click="seek(line)"
            >
              {{ line.text }}
            </button>
            <p v-else class="stage__line stage__line--plain" :data-lyric-index="index">
              {{ line.text }}
            </p>
          </li>
        </ol>
      </div>

      <footer class="stage__foot">
        <span>{{ lyricsStore.synced ? t('Click a line to play from there') : '' }}</span>
        <span class="stage__hint-key">Esc {{ t('Close') }}</span>
      </footer>
    </section>
  </Teleport>
</template>

<style scoped>
.stage {
  position: fixed;
  outline: none;
  inset: 0;
  z-index: 68;
  display: flex;
  flex-direction: column;
  background: var(--flux-bg);
  color: var(--flux-text);
  animation: stage-in var(--motion-base) var(--flux-ease) both;
}

@keyframes stage-in {
  from {
    opacity: 0;
    transform: scale(0.995);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.stage__wash {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.stage__art-blur {
  position: absolute;
  inset: -20%;
  filter: blur(80px) saturate(135%);
  opacity: 0.8;
  transform: scale(1.12);
}

.stage__veil {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(90% 70% at 20% 0%, hsl(var(--stage-hue) 60% 32% / 0.28), transparent 64%),
    linear-gradient(180deg, rgba(4, 5, 9, 0.42), rgba(4, 5, 9, 0.84));
}

.stage__head {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 26px 12px;
}

.stage__song {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  margin-right: auto;
}

.stage__title {
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.stage__sub {
  font-size: 12px;
  color: var(--flux-text-muted);
}

.stage__btn {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--flux-hairline);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease,
    transform var(--motion-quick) var(--flux-ease);
}

.stage__btn:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.12);
  transform: translateY(-1px);
}

.stage__btn--close:hover {
  color: #fff;
  background: rgba(232, 17, 35, 0.85);
  border-color: rgba(232, 17, 35, 0.6);
}

.stage__btn:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 2px;
}

.stage__body {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 26px clamp(20px, 8vw, 140px) 40px;
  scrollbar-width: none;
  mask-image: linear-gradient(to bottom, transparent 0, #000 8%, #000 88%, transparent);
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 8%, #000 88%, transparent);
}

.stage__list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0 auto;
  max-width: 780px;
  padding: 34vh 0;
  list-style: none;
}

.stage__line {
  display: block;
  width: 100%;
  padding: 7px 6px;
  border-radius: 10px;
  text-align: left;
  font-size: clamp(20px, 2.6vw, 30px);
  line-height: 1.32;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: rgba(255, 255, 255, 0.34);
  transition:
    color var(--motion-base) ease,
    transform var(--motion-base) var(--flux-ease),
    opacity var(--motion-base) ease;
}

.stage__line--past {
  color: rgba(255, 255, 255, 0.22);
}

button.stage__line:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.04);
}

.stage__line--active {
  color: var(--accent);
  transform: translateX(8px);
}

.stage__line--plain {
  font-weight: 500;
  color: rgba(255, 255, 255, 0.55);
}

.stage__line:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: -2px;
}

.stage__hint {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 520px;
  margin: 18vh auto 0;
  text-align: center;
  color: var(--flux-text-muted);
}

.stage__hint-title {
  font-size: 20px;
  font-weight: 650;
  color: var(--flux-text);
}

.stage__hint-note {
  font-size: 13px;
  line-height: 1.6;
  color: var(--flux-text-dim);
}

.stage__foot {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 26px 18px;
  font-size: 11px;
  color: var(--flux-text-dim);
}

.stage__foot > span:first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stage__hint-key {
  flex: none;
  white-space: nowrap;
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--flux-hairline);
}

@media (max-width: 700px) {
  .stage__head {
    padding: 16px 16px 8px;
  }

  .stage__body {
    padding: 16px 18px 28px;
  }

  .stage__line {
    font-size: 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .stage,
  .stage__line {
    animation: none;
    transition: none;
  }
}
</style>
