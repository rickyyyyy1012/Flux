<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import { ref, watch } from 'vue'

import { t } from '@/i18n'
import { useSettingsStore } from '@/stores/settings'
import { ACCENT_PRESETS, accentInk, normalizeAccent } from '@/utils/accent'

withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })

const settings = useSettingsStore()
const draft = ref(settings.accent ?? '')
const error = ref<string | null>(null)

watch(
  () => settings.accent,
  (next) => {
    draft.value = next ?? ''
  },
)

function apply(hex: string): void {
  error.value = null
  settings.setAccent(hex)
  draft.value = settings.accent ?? ''
}

function clear(): void {
  error.value = null
  settings.resetAccent()
  draft.value = ''
}

/** Reads the hex field; invalid text is rejected and the accent stays as it was. */
function commit(): void {
  const raw = draft.value.trim()
  if (!raw) {
    clear()
    return
  }
  const hex = normalizeAccent(raw)
  if (!hex) {
    error.value = t('Use 3 or 6 hex digits, like #38BDF8.')
    return
  }
  apply(hex)
}
</script>

<template>
  <div class="accent" :class="{ 'accent--compact': compact }">
    <div class="accent__presets" role="group" :aria-label="t('Accent presets')">
      <button
        v-for="preset in ACCENT_PRESETS"
        :key="preset.hex"
        class="accent__swatch"
        :class="{ 'accent__swatch--active': settings.accent === preset.hex }"
        type="button"
        :style="{ background: preset.hex }"
        :aria-label="t('Accent {name}', { name: preset.name })"
        :aria-pressed="settings.accent === preset.hex"
        :title="preset.name"
        @click="apply(preset.hex)"
      >
        <Check
          v-if="settings.accent === preset.hex"
          :size="compact ? 9 : 12"
          :stroke-width="3"
          :color="accentInk(preset.hex)"
        />
      </button>
    </div>

    <div class="accent__row">
      <input
        class="accent__hex"
        type="text"
        :value="draft"
        maxlength="7"
        spellcheck="false"
        autocomplete="off"
        :aria-label="t('Custom accent hex')"
        placeholder="#RRGGBB"
        @input="draft = ($event.target as HTMLInputElement).value"
        @change="commit"
        @blur="commit"
        @keydown.enter.prevent="commit"
      />
      <input
        class="accent__picker"
        type="color"
        :value="settings.accent ?? settings.activeTheme.accent"
        :aria-label="t('Pick a custom accent colour')"
        @input="apply(($event.target as HTMLInputElement).value)"
      />
      <button class="accent__reset" type="button" :disabled="!settings.accent" @click="clear">
        {{ t('Reset to theme default') }}
      </button>
    </div>

    <p v-if="error" class="accent__error" role="alert">{{ error }}</p>
    <p v-else-if="settings.accent" class="accent__status">
      {{ t('Custom accent {hex}', { hex: settings.accent }) }}
    </p>
  </div>
</template>

<style scoped>
.accent {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.accent__presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.accent__swatch {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  transition:
    transform var(--motion-quick) var(--flux-ease),
    box-shadow var(--motion-quick) ease;
}

.accent__swatch:hover {
  transform: translateY(-2px);
}

.accent__swatch--active {
  box-shadow:
    0 0 0 2px var(--flux-bg),
    0 0 0 3px var(--flux-focus);
}

.accent__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.accent__hex {
  width: 96px;
  height: 30px;
  padding: 0 9px;
  border-radius: 8px;
  font-family: inherit;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border-hairline-strong);
  outline: none;
}

.accent__hex::placeholder {
  color: var(--flux-text-dim);
}

.accent__hex:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.accent__picker {
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border-hairline-strong);
  cursor: pointer;
}

.accent__picker::-webkit-color-swatch-wrapper {
  padding: 3px;
}

.accent__picker::-webkit-color-swatch {
  border: 0;
  border-radius: 5px;
}

.accent__picker:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.accent__reset {
  height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 550;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border-hairline);
}

.accent__reset:hover:not(:disabled) {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.09);
}

.accent__reset:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.accent__reset:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.accent__error {
  font-size: 11px;
  color: #ff8b98;
}

.accent__status {
  font-size: 10.5px;
  color: var(--flux-text-dim);
}

/* Compact layout for the demo control panel. */
.accent--compact {
  gap: 6px;
}

.accent--compact .accent__presets {
  gap: 4px;
}

.accent--compact .accent__swatch {
  width: 20px;
  height: 20px;
  border-radius: 5px;
}

.accent--compact .accent__row {
  gap: 5px;
}

.accent--compact .accent__hex {
  width: 74px;
  height: 26px;
  font-size: 10.5px;
}

.accent--compact .accent__picker {
  width: 26px;
  height: 26px;
  border-radius: 6px;
}

.accent--compact .accent__reset {
  height: 26px;
  padding: 0 8px;
  font-size: 10.5px;
}

.accent--compact .accent__error,
.accent--compact .accent__status {
  font-size: 10px;
}
</style>
