<script setup lang="ts">
import { X } from 'lucide-vue-next'

import { t } from '@/i18n'
import { dismissTrayHint, trayHint } from '@/services/tray'
</script>

<template>
  <Transition name="tray-hint">
    <div v-if="trayHint" class="tray-hint" role="status" aria-live="polite">
      <div class="tray-hint__copy">
        <p class="tray-hint__title">{{ t('Flux is still running in the tray') }}</p>
        <p class="tray-hint__note">
          {{ t('Right-click the tray icon and choose Quit to close Flux.') }}
        </p>
      </div>
      <button
        class="tray-hint__close"
        type="button"
        :aria-label="t('Dismiss tray hint')"
        @click="dismissTrayHint"
      >
        <X :size="13" :stroke-width="2" />
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.tray-hint {
  position: fixed;
  left: 50%;
  bottom: calc(var(--flux-player) + 16px);
  z-index: 56;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  max-width: min(440px, calc(100vw - 32px));
  padding: 9px 8px 9px 14px;
  border-radius: 11px;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 18px 40px -24px rgba(0, 0, 0, 0.95);
  transform: translateX(-50%);
}

.tray-hint__copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.tray-hint__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
}

.tray-hint__note {
  font-size: 11px;
  line-height: 1.35;
  color: var(--text-dim);
}

.tray-hint__close {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  border-radius: 7px;
  color: var(--text-dim);
  transition:
    background var(--motion-quick) ease,
    color var(--motion-quick) ease;
}

.tray-hint__close:hover {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.08);
}

.tray-hint-enter-active,
.tray-hint-leave-active {
  transition:
    opacity var(--motion-base) ease,
    transform var(--motion-base) var(--flux-ease);
}

.tray-hint-enter-from,
.tray-hint-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}
</style>
