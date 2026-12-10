<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/i18n'
import {
  dismissUpdate,
  downloadUpdate,
  installUpdate,
  updater,
} from '@/services/updater'

const visible = computed(
  () =>
    updater.version !== null &&
    (updater.phase === 'available' ||
      updater.phase === 'downloading' ||
      updater.phase === 'ready' ||
      updater.phase === 'installing'),
)

const title = computed(() =>
  updater.phase === 'available' || updater.phase === 'downloading'
    ? t('Flux {version} is available', { version: updater.version ?? '' })
    : t('Update ready'),
)

const percent = computed(() => Math.round(updater.percent))
</script>

<template>
  <Transition name="update">
    <aside
      v-if="visible"
      class="update"
      role="status"
      aria-live="polite"
      aria-label="Flux update"
    >
      <div class="update__copy">
        <p class="update__title">{{ title }}</p>
        <p class="update__hint">
          {{
            updater.phase === 'ready' || updater.phase === 'installing'
              ? t('The installer is downloaded. Install it now to restart with the new version.')
              : t('A new version is ready. You can download it now or later.')
          }}
        </p>
      </div>

      <div v-if="updater.phase === 'downloading'" class="update__progress">
        <div class="update__track">
          <span class="update__fill" :style="{ width: `${percent}%` }" />
        </div>
        <span class="update__percent">{{ percent }}%</span>
      </div>

      <p v-if="updater.error" class="update__error">{{ updater.error }}</p>

      <div class="update__actions">
        <template v-if="updater.phase === 'available'">
          <button class="update__button" type="button" @click="dismissUpdate">
            {{ t('Later') }}
          </button>
          <button
            class="update__button update__button--accent"
            type="button"
            @click="downloadUpdate"
          >
            {{ t('Download') }}
          </button>
        </template>

        <template v-else-if="updater.phase === 'downloading'">
          <span class="update__status">{{ t('Downloading update…') }}</span>
        </template>

        <template v-else-if="updater.phase === 'ready'">
          <button class="update__button" type="button" @click="dismissUpdate">
            {{ t('Later') }}
          </button>
          <button
            class="update__button update__button--accent"
            type="button"
            @click="installUpdate"
          >
            {{ t('Install and restart') }}
          </button>
        </template>

        <template v-else>
          <span class="update__status">{{ t('Installing update…') }}</span>
        </template>
      </div>
    </aside>
  </Transition>
</template>

<style scoped>
.update {
  position: fixed;
  right: 18px;
  bottom: calc(var(--flux-player) + 16px);
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 348px;
  max-width: calc(100vw - 36px);
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 22px 48px -26px rgba(0, 0, 0, 0.95);
}

.update__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.update__hint {
  margin-top: 3px;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--text-dim);
}

.update__progress {
  display: flex;
  align-items: center;
  gap: 9px;
}

.update__track {
  flex: 1;
  height: 4px;
  border-radius: 999px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.09);
}

.update__fill {
  display: block;
  height: 100%;
  background: var(--accent);
  transition: width 0.25s linear;
}

.update__percent {
  width: 33px;
  text-align: right;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.update__error {
  font-size: 11.5px;
  color: var(--text-primary);
}

.update__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.update__status {
  margin-right: auto;
  font-size: 11.5px;
  color: var(--text-muted);
}

.update__button {
  padding: 7px 12px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border-hairline);
  cursor: pointer;
  transition:
    background var(--motion-quick) ease,
    color var(--motion-quick) ease;
}

.update__button:hover {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.09);
}

.update__button--accent {
  color: #fff;
  background: var(--accent);
  border-color: transparent;
}

.update__button--accent:hover {
  color: #fff;
  background: var(--accent);
  filter: brightness(1.08);
}

.update-enter-active,
.update-leave-active {
  transition:
    opacity var(--motion-base) ease,
    transform var(--motion-base) var(--flux-ease);
}

.update-enter-from,
.update-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
