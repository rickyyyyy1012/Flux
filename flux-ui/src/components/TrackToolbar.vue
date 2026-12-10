<script setup lang="ts">
import { ArrowDownAZ, ArrowUpAZ, Search, X } from 'lucide-vue-next'

import { t } from '@/i18n'
import { SORT_OPTIONS, type SortKey } from '@/utils/trackOrder'

const props = defineProps<{
  query: string
  sortKey: SortKey
  ascending: boolean
  shown: number
  total: number
}>()

const emit = defineEmits<{
  'update:query': [value: string]
  'update:sortKey': [value: SortKey]
  'update:ascending': [value: boolean]
  reset: []
}>()

function onQuery(event: Event): void {
  emit('update:query', (event.target as HTMLInputElement).value)
}

function onSort(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as SortKey
  emit('update:sortKey', value)
}

const countLabel = (): string =>
  props.query.trim()
    ? t('{shown} of {total} tracks', { shown: props.shown, total: props.total })
    : t('{count} tracks', { count: props.total })

const isCustom = (): boolean => Boolean(props.query.trim()) || props.sortKey !== 'default'
</script>

<template>
  <div class="trackbar">
    <label class="trackbar__filter">
      <Search :size="14" :stroke-width="2" class="trackbar__glyph" />
      <input
        class="trackbar__input"
        type="text"
        :value="query"
        :placeholder="t('Filter by title, artist or album')"
        :aria-label="t('Filter tracks')"
        spellcheck="false"
        autocomplete="off"
        @input="onQuery"
      />
      <button
        v-if="query"
        class="trackbar__wipe"
        type="button"
        :aria-label="t('Clear the filter')"
        @click="emit('update:query', '')"
      >
        <X :size="12" :stroke-width="2.4" />
      </button>
    </label>

    <label class="trackbar__sort">
      <span class="trackbar__label">{{ t('Sort') }}</span>
      <select
        class="trackbar__select"
        :value="sortKey"
        :aria-label="t('Sort tracks')"
        @change="onSort"
      >
        <option v-for="option in SORT_OPTIONS" :key="option.value" :value="option.value">
          {{ t(option.label) }}
        </option>
      </select>
    </label>

    <button
      v-if="sortKey !== 'default'"
      class="trackbar__direction"
      type="button"
      :aria-label="t(ascending ? 'Sorted A to Z. Switch to Z to A.' : 'Sorted Z to A. Switch to A to Z.')"
      :title="t(ascending ? 'Sorted A to Z' : 'Sorted Z to A')"
      @click="emit('update:ascending', !ascending)"
    >
      <ArrowDownAZ v-if="ascending" :size="13" :stroke-width="2" />
      <ArrowUpAZ v-else :size="13" :stroke-width="2" />
      <span>{{ ascending ? 'A→Z' : 'Z→A' }}</span>
    </button>

    <p class="trackbar__count" aria-live="polite">{{ countLabel() }}</p>

    <button
      class="trackbar__reset"
      type="button"
      :disabled="!isCustom()"
      @click="emit('reset')"
    >
      {{ t('Clear') }}
    </button>
  </div>
</template>

<style scoped>
.trackbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 12px 12px;
}

.trackbar__filter {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1 1 220px;
  max-width: 320px;
  height: 32px;
  padding: 0 8px 0 10px;
  gap: 7px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--flux-hairline);
}

.trackbar__filter:focus-within {
  border-color: var(--flux-accent-line);
}

.trackbar__glyph {
  flex: 0 0 auto;
  color: var(--flux-text-dim);
}

.trackbar__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: none;
  background: none;
  font-family: inherit;
  font-size: 12px;
  color: var(--flux-text);
}

.trackbar__input::placeholder {
  color: var(--flux-text-dim);
}

.trackbar__wipe {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  border-radius: 5px;
  color: var(--flux-text-dim);
  background: rgba(255, 255, 255, 0.06);
}

.trackbar__wipe:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.12);
}

.trackbar__sort {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 10px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--flux-hairline);
}

.trackbar__label {
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--flux-text-dim);
}

.trackbar__select {
  height: 100%;
  border: 0;
  outline: none;
  background: none;
  font-family: inherit;
  font-size: 12px;
  font-weight: 550;
  color: var(--flux-text);
  cursor: pointer;
}

.trackbar__direction {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 10px;
  border-radius: 9px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--flux-hairline);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease;
}

.trackbar__direction:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.09);
}

.trackbar__count {
  margin-left: auto;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  color: var(--flux-text-dim);
}

.trackbar__reset {
  height: 32px;
  padding: 0 11px;
  border-radius: 9px;
  font-size: 11.5px;
  font-weight: 550;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--flux-hairline);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease,
    opacity var(--motion-quick) ease;
}

.trackbar__reset:hover:not(:disabled) {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.09);
}

.trackbar__reset:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* Keyboard focus keeps the app's accent ring. */
.trackbar__input:focus-visible,
.trackbar__wipe:focus-visible,
.trackbar__select:focus-visible,
.trackbar__direction:focus-visible,
.trackbar__reset:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

@media (max-width: 700px) {
  .trackbar__count {
    margin-left: 0;
  }
}
</style>
