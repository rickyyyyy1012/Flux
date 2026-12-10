<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import type { Playlist } from '@/types'
import { t } from '@/i18n'

/** Rename and Delete for one playlist, drawn at the pointer or the button. */
const props = defineProps<{ playlist: Playlist; x: number; y: number }>()

const emit = defineEmits<{ rename: []; delete: []; close: [] }>()

const confirming = ref(false)

const left = `${Math.max(8, Math.min(props.x, window.innerWidth - 212))}px`
const top = `${Math.max(8, Math.min(props.y, window.innerHeight - 152))}px`

function onPointerDown(event: PointerEvent): void {
  const target = event.target as HTMLElement | null
  if (target?.closest('.playlist-menu')) return
  emit('close')
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  emit('close')
}

onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div class="playlist-menu" role="menu" :style="{ left, top }">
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
