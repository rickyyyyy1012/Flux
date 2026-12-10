<script setup lang="ts">
import { Maximize2, MicVocal, X } from 'lucide-vue-next'
import { computed, nextTick, ref, watch } from 'vue'

import ExplicitBadge from './ExplicitBadge.vue'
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

const lines = computed(() => lyricsStore.lyrics?.lines ?? [])
const active = computed(() => activeLineIndex(lines.value, player.positionMs))
const hasTrack = computed(() => Boolean(player.currentTrack))

/** Loading starts when the panel opens and when the song changes. */
watch(
  [() => player.currentTrack?.id, () => ui.lyricsOpen],
  () => {
    if (ui.lyricsOpen) void lyricsStore.load(player.currentTrack)
  },
  { immediate: true },
)

/** Keep the line that plays now in the middle of the panel. */
watch(active, (index) => {
  if (ui.lyricsOpen) void centerLine(index)
})

watch(
  () => ui.lyricsOpen,
  (open) => {
    if (open) void centerLine(active.value, false)
  },
)

// The words arrive after the panel opens, so centre them once they are there.
watch(
  () => lines.value.length,
  () => {
    if (ui.lyricsOpen) void centerLine(active.value, false)
  },
)

/** `smooth` is off for the first paint, so the panel never opens at the top. */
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

/** A click on a timed line plays from that line. Plain lines do nothing. */
function seek(line: LyricLine): void {
  if (line.time === null || !player.hasQueue) return
  player.seekTo(line.time * 1000)
}
</script>

<template>
  <Transition name="panel">
    <aside v-if="ui.lyricsOpen" class="lyrics" :aria-label="t('Lyrics')">
    <header class="lyrics__head">
      <span class="lyrics__icon" aria-hidden="true">
        <MicVocal :size="13" :stroke-width="2" />
      </span>
      <span class="lyrics__title">{{ t('Lyrics') }}</span>
      <button
        class="lyrics__btn"
        type="button"
        :aria-label="t('Full screen')"
        :title="t('Full screen')"
        @click="ui.openLyricsFull()"
      >
        <Maximize2 :size="13" :stroke-width="2" />
      </button>
      <button
        class="lyrics__btn"
        type="button"
        :aria-label="t('Close lyrics')"
        :title="t('Close')"
        @click="ui.closeLyrics()"
      >
        <X :size="14" :stroke-width="2" />
      </button>
    </header>

    <div ref="body" class="lyrics__body" role="list" :aria-label="t('Lyrics')">
      <p v-if="!hasTrack" class="lyrics__hint">{{ t('Pick a song to see its lyrics') }}</p>

      <p v-else-if="lyricsStore.loading" class="lyrics__hint">{{ t('Loading lyrics…') }}</p>

      <div v-else-if="!lyricsStore.hasLyrics" class="lyrics__hint">
        <p>{{ t('No lyrics for this song') }}</p>
        <p class="lyrics__note">{{ t('Lyrics come from LRCLIB, a free and open lyrics library.') }}</p>
      </div>

      <template v-else>
        <p class="lyrics__song">
          <span class="lyrics__name u-clip">{{ player.currentTrack?.title }}</span>
          <ExplicitBadge v-if="player.currentTrack?.explicit" />
        </p>
        <p class="lyrics__artist u-clip">{{ player.currentTrack?.artist }}</p>

        <ol class="lyrics__list">
          <li v-for="(line, index) in lines" :key="`${index}:${line.text}`" role="listitem">
            <button
              v-if="line.time !== null"
              class="lyrics__line"
              :class="{ 'lyrics__line--active': index === active }"
              type="button"
              :data-lyric-index="index"
              @click="seek(line)"
            >
              {{ line.text }}
            </button>
            <p v-else class="lyrics__line lyrics__line--plain" :data-lyric-index="index">
              {{ line.text }}
            </p>
          </li>
        </ol>
      </template>
    </div>

    <footer v-if="lyricsStore.synced" class="lyrics__foot">
      {{ t('Click a line to play from there') }}
    </footer>
    </aside>
  </Transition>
</template>

<style scoped>
.lyrics {
  position: fixed;
  right: 16px;
  bottom: calc(var(--flux-player) + 10px);
  z-index: 26;
  display: flex;
  flex-direction: column;
  width: min(336px, calc(100vw - 32px));
  max-height: min(62vh, 540px);
  padding: 10px 10px 12px;
  border-radius: 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 26px 60px -30px rgba(0, 0, 0, 0.95);
  backdrop-filter: blur(26px) saturate(140%);
}

.lyrics__head {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 2px 4px 8px;
}

.lyrics__icon {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  color: var(--accent);
  background: var(--accent-soft);
}

.lyrics__title {
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--flux-text);
}

.lyrics__btn {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  margin-left: auto;
  border-radius: 6px;
  color: var(--flux-text-dim);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease;
}

.lyrics__btn + .lyrics__btn {
  margin-left: 0;
}

.lyrics__btn:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.08);
}

.lyrics__btn:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.lyrics__body {
  position: relative;
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  padding: 4px 6px;
  scrollbar-width: none;
  mask-image: linear-gradient(to bottom, transparent 0, #000 34px, #000 calc(100% - 34px), transparent);
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0,
    #000 34px,
    #000 calc(100% - 34px),
    transparent
  );
}

.lyrics__hint {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 6px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--flux-text-muted);
}

.lyrics__note {
  font-size: 11px;
  color: var(--flux-text-dim);
}

.lyrics__song {
  display: flex;
  align-items: center;
  min-width: 0;
  font-size: 11px;
  font-weight: 620;
  color: var(--flux-text);
}

.lyrics__name {
  min-width: 0;
}

.lyrics__artist {
  margin-bottom: 8px;
  font-size: 10.5px;
  color: var(--flux-text-dim);
}

.lyrics__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 12px 0 18px;
  list-style: none;
}

.lyrics__line {
  display: block;
  width: 100%;
  padding: 6px 4px;
  border-radius: 7px;
  text-align: left;
  font-size: 13.5px;
  line-height: 1.4;
  font-weight: 550;
  color: var(--flux-text-muted);
  transition:
    color var(--motion-base) ease,
    transform var(--motion-base) var(--flux-ease);
}

button.lyrics__line:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.05);
}

.lyrics__line--active {
  color: var(--accent);
  transform: translateX(3px);
}

.lyrics__line--plain {
  color: var(--flux-text-muted);
  font-weight: 450;
}

.lyrics__line:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: -2px;
}

.lyrics__foot {
  padding: 6px 6px 0;
  font-size: 10px;
  color: var(--flux-text-dim);
}
</style>
