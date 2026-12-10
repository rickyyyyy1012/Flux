<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import type { Playlist } from '@/types'
import { t } from '@/i18n'
import { announceMenuOpened, onOtherMenuOpened } from '@/services/popovers'

/** Rename and Delete for one playlist, drawn at the pointer or the button. */
const props = defineProps<{
  playlist: Playlist | null
  x: number
  y: number
  trigger: HTMLElement | null
}>()

const emit = defineEmits<{ rename: []; delete: []; close: [restoreFocus?: boolean] }>()

const confirming = ref(false)
const menuEl = ref<HTMLElement | null>(null)
const menuOwner = `playlist-menu-${Math.random().toString(36).slice(2)}`
let stopOtherMenuListener: (() => void) | undefined

const left = computed(() => `${Math.max(8, Math.min(props.x, window.innerWidth - 212))}px`)
const top = computed(() => `${Math.max(8, Math.min(props.y, window.innerHeight - 152))}px`)

/** Keyboard users land on the first action; mouse users can keep moving. */
function focusFirst(): void {
  if (!props.playlist) return
  void nextTick(() => {
    menuEl.value?.querySelector<HTMLElement>('[role="menuitem"], button')?.focus()
  })
}

function onPointerDown(event: PointerEvent): void {
  if (!props.playlist) return
  const target = event.target as HTMLElement | null
  if (target?.closest('.playlist-menu')) return
  // The trigger closes its own menu on click; do not close it first and reopen it.
  if (props.trigger && target && props.trigger.contains(target)) return
  if (target?.closest('[aria-haspopup="menu"]')) return
  emit('close', false)
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.playlist || event.key !== 'Escape') return
  event.preventDefault()
  emit('close', true)
}

function onScroll(event: Event): void {
  if (!props.playlist) return
  if (menuEl.value && event.target instanceof Node && menuEl.value.contains(event.target)) return
  emit('close', false)
}

watch(
  () => props.playlist?.id,
  (id) => {
    confirming.value = false
    if (!id) return
    announceMenuOpened(menuOwner)
    focusFirst()
  },
)
watch(confirming, focusFirst)

onMounted(() => {
  stopOtherMenuListener = onOtherMenuOpened(menuOwner, () => {
    if (props.playlist) emit('close', false)
  })
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKeydown)
  window.addEventListener('scroll', onScroll, true)
  if (props.playlist) {
    announceMenuOpened(menuOwner)
    focusFirst()
  }
})

onBeforeUnmount(() => {
  stopOtherMenuListener?.()
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeydown)
  window.removeEventListener('scroll', onScroll, true)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="row-menu" appear>
      <div v-if="playlist" ref="menuEl" class="playlist-menu" role="menu" :style="{ left, top }">
        <template v-if="!confirming">
          <p class="playlist-menu__title u-clip">{{ playlist.name }}</p>
          <button class="playlist-menu__item" type="button" role="menuitem" @click="emit('rename')">
            {{ t('Rename') }}
          </button>
          <button
            class="playlist-menu__item playlist-menu__item--danger"
            type="button"
            role="menuitem"
            @click="confirming = true"
          >
            {{ t('Delete') }}
          </button>
        </template>

        <template v-else>
          <p class="playlist-menu__title u-clip">
            {{ t('Delete “{name}”?', { name: playlist.name }) }}
          </p>
          <p class="playlist-menu__note">
            {{ t('It goes from this app only. This cannot be undone.') }}
          </p>
          <div class="playlist-menu__row">
            <button class="playlist-menu__btn" type="button" @click="confirming = false">
              {{ t('Cancel') }}
            </button>
            <button
              class="playlist-menu__btn playlist-menu__btn--danger"
              type="button"
              @click="emit('delete')"
            >
              {{ t('Delete') }}
            </button>
          </div>
        </template>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.playlist-menu {
  position: fixed;
  z-index: 72;
  width: 196px;
  padding: 4px;
  border-radius: 10px;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 22px 50px -26px rgba(0, 0, 0, 0.95);
  transform-origin: top right;
}

.playlist-menu__title {
  padding: 5px 8px 4px;
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--flux-text-dim);
}

.playlist-menu__note {
  padding: 0 8px 6px;
  font-size: 11px;
  line-height: 1.35;
  color: var(--flux-text-muted);
}

.playlist-menu__row {
  display: flex;
  gap: 4px;
  padding: 2px 4px 4px;
}

.playlist-menu__item {
  display: block;
  width: 100%;
  padding: 7px 8px;
  border-radius: 7px;
  text-align: left;
  font-size: 12px;
  color: var(--flux-text);
}

.playlist-menu__item:hover {
  background: rgba(255, 255, 255, 0.08);
}

.playlist-menu__item--danger {
  color: #ff9aa6;
}

.playlist-menu__btn {
  flex: 1;
  height: 26px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.06);
}

.playlist-menu__btn:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.11);
}

.playlist-menu__btn--danger {
  color: var(--accent-ink);
  background: var(--accent);
}

.playlist-menu__btn--danger:hover {
  color: var(--accent-ink);
  background: var(--accent);
  filter: brightness(1.08);
}

.playlist-menu__item:focus-visible,
.playlist-menu__btn:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: -2px;
}
</style>
