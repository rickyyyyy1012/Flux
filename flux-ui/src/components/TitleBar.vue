<script setup lang="ts">
import { Maximize2, Minus, X } from 'lucide-vue-next'

import { t } from '@/i18n'
import { closeWindow, dragWindow, minimizeWindow, toggleMaximizeWindow } from '@/services/ipc'
</script>

<template>
  <header class="titlebar" @mousedown.self="dragWindow">
    <div class="titlebar__brand" @mousedown.self="dragWindow">
      <span class="titlebar__dot" aria-hidden="true" />
      <span class="titlebar__label">Flux</span>
    </div>

    <div class="titlebar__controls">
      <button class="chrome" type="button" :aria-label="t('Minimize')" @click="minimizeWindow">
        <Minus :size="14" :stroke-width="1.8" />
      </button>
      <button class="chrome" type="button" :aria-label="t('Maximize')" @click="toggleMaximizeWindow">
        <Maximize2 :size="12" :stroke-width="1.8" />
      </button>
      <button
        class="chrome chrome--close"
        type="button"
        :aria-label="t('Close')"
        @click="closeWindow"
      >
        <X :size="14" :stroke-width="1.8" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.titlebar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: var(--flux-titlebar);
  padding-left: 20px;
  background: var(--flux-bg);
  border-bottom: 1px solid transparent;
  flex: 0 0 var(--flux-titlebar);
}

.titlebar__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 100%;
  flex: 1;
}

.titlebar__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--flux-accent);
  box-shadow: 0 0 12px rgba(250, 45, 72, 0.65);
}

.titlebar__label {
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--flux-text-dim);
}

.titlebar__controls {
  display: flex;
  height: 100%;
  align-items: flex-start;
}

.chrome {
  display: grid;
  place-items: center;
  width: 46px;
  height: 100%;
  color: var(--flux-text-muted);
  transition:
    background var(--motion-quick) ease,
    color var(--motion-quick) ease;
}

.chrome:hover {
  background: rgba(255, 255, 255, 0.07);
  color: var(--flux-text);
}

.chrome--close:hover {
  background: #e81123;
  color: #fff;
}
</style>
