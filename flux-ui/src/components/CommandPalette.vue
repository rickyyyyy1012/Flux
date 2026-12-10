<script setup lang="ts">
import { Disc3, ListMusic, Music4, Search, Sparkles, Users } from 'lucide-vue-next'
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import { t } from '@/i18n'
import { THEMES, useSettingsStore } from '@/stores/settings'
import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'
import { useUiStore } from '@/stores/ui'
import type { CommandItem, CommandKind } from '@/utils/commandSearch'
import { buildCommandIndex, searchIndex } from '@/utils/commandSearch'

const ui = useUiStore()
const library = useLibraryStore()
const player = usePlayerStore()
const settings = useSettingsStore()
const router = useRouter()

const query = ref('')
const activeIndex = ref(0)
const input = ref<HTMLInputElement | null>(null)

// Build the index only when the library changes, not on every key press.
const commandIndex = computed(() => buildCommandIndex(library.playlists))
const results = computed(() => searchIndex(commandIndex.value, query.value))
const rows = computed(() => {
  let index = 0
  return results.value.groups.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ item, index: index++ })),
  }))
})
const activeItem = computed<CommandItem | undefined>(() => results.value.items[activeIndex.value])

const ICONS: Record<CommandKind, typeof Music4> = {
  song: Music4,
  artist: Users,
  album: Disc3,
  playlist: ListMusic,
  action: Sparkles,
}

const FOOTER = [
  { keys: ['↑', '↓'], label: 'move' },
  { keys: ['Enter'], label: 'open' },
  { keys: ['Esc'], label: 'close' },
]

/** Search needs the song lists, so fill the cache once the box opens. */
function warmIndex(): void {
  for (const playlist of library.playlists) {
    if (!playlist.tracksLoaded && !playlist.tracks.length) void library.ensureTracks(playlist)
  }
}

watch(
  () => ui.paletteOpen,
  (open) => {
    if (!open) return
    query.value = ''
    activeIndex.value = 0
    warmIndex()
    void nextTick(() => input.value?.focus())
  },
)

// A shorter list must not leave the highlight past the end.
watch(
  () => results.value.total,
  (total) => {
    if (activeIndex.value >= total) activeIndex.value = Math.max(0, total - 1)
  },
)

function scrollActiveIntoView(): void {
  void nextTick(() => {
    document
      .querySelector(`[data-command-index="${activeIndex.value}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  })
}

function move(step: number): void {
  const total = results.value.total
  if (!total) return
  activeIndex.value = (activeIndex.value + step + total) % total
  scrollActiveIntoView()
}

function onKey(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    move(1)
    return
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    move(-1)
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    if (activeItem.value) void run(activeItem.value)
  }
}

async function run(item: CommandItem): Promise<void> {
  ui.closePalette()

  if (item.kind === 'action') {
    if (item.id === 'action:settings') {
      void router.push('/settings')
      return
    }
    if (item.id === 'action:listening') {
      void router.push('/listening')
      return
    }
    if (item.id === 'action:help') {
      void router.push('/help')
      return
    }
    if (item.id === 'action:theme') {
      const index = THEMES.findIndex((theme) => theme.id === settings.theme)
      const next = THEMES[(index + 1) % THEMES.length]
      settings.setTheme(next.id)
      ui.showToast(t('{name} theme', { name: next.name }))
    }
    return
  }

  if (item.kind === 'song' && item.track) {
    if (!player.canPlay) {
      ui.showToast(t('Sign in to play a song'))
      return
    }
    await player.playTrack(item.track)
    ui.showToast(t('Playing “{title}”', { title: item.track.title }))
    return
  }

  if (item.kind === 'playlist' && item.playlistId) {
    void router.push(`/playlist/${item.playlistId}`)
    return
  }

  if (item.kind === 'artist' || item.kind === 'album') {
    void router.push({ path: '/search', query: { q: item.title } })
  }
}
</script>

<template>
  <Transition name="palette">
    <div
      v-if="ui.paletteOpen"
      class="palette"
      role="presentation"
      @mousedown.self="ui.closePalette()"
    >
      <div class="palette__dialog" role="dialog" aria-modal="true" :aria-label="t('Search Flux')">
        <div class="palette__field">
          <Search :size="17" :stroke-width="1.9" class="palette__icon" />
          <input
            ref="input"
            v-model="query"
            type="text"
            class="palette__input"
            :placeholder="t('Search songs, artists, albums, playlists…')"
            autocomplete="off"
            spellcheck="false"
            :aria-label="t('Search songs, artists, albums, playlists and actions')"
            aria-controls="command-results"
            @keydown="onKey"
          />
          <kbd class="palette__key">Esc</kbd>
        </div>

        <p class="palette__count" aria-live="polite">
          {{ results.total === 1 ? t('1 result') : t('{count} results', { count: results.total }) }}
          <span v-if="query.trim()">{{ t('for “{query}”', { query: query.trim() }) }}</span>
        </p>

        <div id="command-results" class="palette__body" role="listbox" :aria-label="t('Results')">
          <div v-for="group in rows" :key="group.kind" class="group">
            <p class="group__label">{{ t(group.label) }}</p>
            <button
              v-for="row in group.items"
              :key="row.item.id"
              class="row"
              :class="{ 'row--active': row.index === activeIndex }"
              type="button"
              role="option"
              :aria-selected="row.index === activeIndex"
              :data-command-index="row.index"
              @click="run(row.item)"
              @mousemove="activeIndex = row.index"
            >
              <span class="row__icon">
                <component :is="ICONS[row.item.kind]" :size="15" :stroke-width="1.9" />
              </span>
              <span class="row__copy">
                <span class="row__title u-clip">{{ t(row.item.title) }}</span>
                <span class="row__sub u-clip">{{ t(row.item.subtitle) }}</span>
              </span>
              <span class="row__verb">
                {{ row.item.kind === 'song' ? t('Play') : row.item.kind === 'action' ? t('Run') : t('Open') }}
              </span>
            </button>
          </div>

          <div v-if="!results.total" class="empty">
            <p class="empty__title">{{ t('No matches for “{query}”.', { query: query.trim() }) }}</p>
            <p class="empty__hint">
              {{ t('Try a song, artist, album or playlist. Press') }} <kbd>Ctrl</kbd> <kbd>K</kbd>
              {{ t('to open this box from any page.') }}
            </p>
          </div>
        </div>

        <footer class="palette__foot">
          <span v-for="hint in FOOTER" :key="hint.label" class="palette__hint">
            <kbd v-for="key in hint.keys" :key="key" class="palette__key">{{ key }}</kbd>
            {{ t(hint.label) }}
          </span>
          <span class="palette__brand">Flux</span>
        </footer>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.palette {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 12vh 20px 24px;
  background: rgba(4, 5, 9, 0.62);
  backdrop-filter: blur(6px);
}

.palette__dialog {
  display: flex;
  flex-direction: column;
  width: min(560px, 100%);
  max-height: min(64vh, 560px);
  overflow: hidden;
  border-radius: 16px;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow:
    0 30px 70px -30px rgba(0, 0, 0, 0.95),
    0 0 0 1px rgba(255, 255, 255, 0.02);
}

.palette__field {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 0 14px;
  height: 50px;
  flex: 0 0 50px;
  border-bottom: 1px solid var(--border-hairline);
}

.palette__icon {
  flex: 0 0 auto;
  color: var(--flux-accent);
}

.palette__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--text-primary);
  font-family: inherit;
  font-size: 14px;
  letter-spacing: -0.01em;
}

.palette__input::placeholder {
  color: var(--text-dim);
}

.palette__key {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 600;
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border-hairline);
}

.palette__count {
  padding: 9px 16px 3px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.palette__body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
  padding: 6px 8px 10px;
  min-height: 0;
}

.group__label {
  padding: 2px 8px;
  font-size: 9.5px;
  font-weight: 650;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border-radius: 9px;
  text-align: left;
  color: var(--text-muted);
  transition:
    background var(--motion-quick) ease,
    color var(--motion-quick) ease;
}

.row--active {
  color: var(--text-primary);
  background: var(--accent-soft);
}

.row__icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  border-radius: 7px;
  color: var(--text-dim);
  background: rgba(255, 255, 255, 0.05);
}

.row--active .row__icon {
  color: var(--accent-ink);
  background: var(--accent);
}

.row__copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.row__title {
  font-size: 13px;
  font-weight: 550;
}

.row__sub {
  font-size: 11px;
  color: var(--text-dim);
}

.row__verb {
  flex: 0 0 auto;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.row--active .row__verb {
  color: var(--flux-accent);
}

.row:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: -2px;
}

.empty {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 18px 12px 20px;
}

.empty__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.empty__hint {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-dim);
}

.empty__hint kbd {
  display: inline-block;
  padding: 0 4px;
  border-radius: 4px;
  font-size: 10px;
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border-hairline);
}

.palette__foot {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 0 0 auto;
  padding: 8px 14px;
  border-top: 1px solid var(--border-hairline);
  background: rgba(255, 255, 255, 0.014);
}

.palette__hint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: var(--text-dim);
}

.palette__brand {
  margin-left: auto;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.palette-enter-active,
.palette-leave-active {
  transition: opacity var(--motion-base) ease;
}

.palette-enter-active .palette__dialog,
.palette-leave-active .palette__dialog {
  transition: transform var(--motion-base) var(--flux-ease);
}

.palette-enter-from,
.palette-leave-to {
  opacity: 0;
}

.palette-enter-from .palette__dialog,
.palette-leave-to .palette__dialog {
  transform: translateY(-8px) scale(0.99);
}
</style>
