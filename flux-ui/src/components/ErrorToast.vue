<script setup lang="ts">
import { X } from 'lucide-vue-next'

import { t } from '@/i18n'
import { dismissErrorNotice, errorNotice, openLogFolder } from '@/services/errors'

/** "Details" opens the log folder, so the report can be read or attached to a bug. */
function showDetails(): void {
  openLogFolder()
  dismissErrorNotice()
}
</script>

<template>
  <Transition name="error-toast">
    <div v-if="errorNotice" class="error-toast" role="alert">
      <span class="error-toast__text">{{ t('Something went wrong') }}</span>
      <button class="error-toast__action" type="button" @click="showDetails">
        {{ t('Details') }}
      </button>
      <button
        class="error-toast__close"
        type="button"
        :aria-label="t('Dismiss error notice')"
        @click="dismissErrorNotice"
      >
        <X :size="13" :stroke-width="2" />
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.error-toast {
  position: fixed;
  left: 50%;
  bottom: calc(var(--flux-player) + 16px);
  z-index: 56;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(440px, calc(100vw - 32px));
  padding: 7px 8px 7px 14px;
  border-radius: 11px;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 18px 40px -24px rgba(0, 0, 0, 0.95);
  transform: translateX(-50%);
}

.error-toast__text {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
}

.error-toast__action {
  height: 24px;
  padding: 0 9px;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid var(--border-hairline-strong);
  transition: background var(--motion-quick) ease;
}

.error-toast__action:hover {
  background: rgba(255, 255, 255, 0.15);
}

.error-toast__close {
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

.error-toast__close:hover {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.08);
}

.error-toast-enter-active,
.error-toast-leave-active {
  transition:
    opacity var(--motion-base) ease,
    transform var(--motion-base) var(--flux-ease);
}

.error-toast-enter-from,
.error-toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}
</style>
