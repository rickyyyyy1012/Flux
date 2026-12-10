<script setup lang="ts">
import { Check, X } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'

import { t } from '@/i18n'

/** A small name field with Save and Cancel. Enter saves and Esc cancels. */
const props = withDefaults(
  defineProps<{
    value?: string
    label: string
    placeholder?: string
    /** Sidebar size: one short row. */
    compact?: boolean
  }>(),
  { value: '', placeholder: '', compact: false },
)

const emit = defineEmits<{ save: [name: string]; cancel: [] }>()

const text = ref(props.value)
const field = ref<HTMLInputElement | null>(null)

onMounted(() => {
  field.value?.focus()
  field.value?.select()
})

function save(): void {
  const name = text.value.trim()
  if (!name) return
  emit('save', name)
}

function cancel(): void {
  emit('cancel')
}

function onEscape(event: KeyboardEvent): void {
  // Esc closes this field only; the window shortcuts must not see the key.
  event.preventDefault()
  event.stopPropagation()
  cancel()
}
</script>

<template>
  <form class="name-input" :class="{ 'name-input--compact': compact }" @submit.prevent="save">
    <input
      ref="field"
      v-model="text"
      class="name-input__field"
      type="text"
      :aria-label="label"
      :placeholder="placeholder"
      maxlength="80"
      autocomplete="off"
      spellcheck="false"
      @keydown.esc="onEscape"
    />
    <button
      class="name-input__btn"
      type="submit"
      :disabled="!text.trim()"
      :aria-label="t('Save name')"
      :title="t('Save')"
    >
      <Check :size="13" :stroke-width="2.4" />
    </button>
    <button
      class="name-input__btn"
      type="button"
      :aria-label="t('Cancel rename')"
      :title="t('Cancel')"
      @click="cancel"
    >
      <X :size="13" :stroke-width="2.4" />
    </button>
  </form>
</template>

<style scoped>
.name-input {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--flux-accent-line);
}

.name-input__field {
  min-width: 0;
  flex: 1;
  height: 26px;
  padding: 0 6px;
  border-radius: 6px;
  font-size: 12.5px;
  color: var(--flux-text);
  background: transparent;
}

.name-input__field::placeholder {
  color: var(--flux-text-dim);
}

.name-input__field:focus {
  outline: none;
}

.name-input__btn {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  border-radius: 6px;
  color: var(--flux-text-muted);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease,
    opacity var(--motion-quick) ease;
}

.name-input__btn:hover:not(:disabled) {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.1);
}

.name-input__btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.name-input__btn:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.name-input--compact {
  padding: 2px;
}

.name-input--compact .name-input__field {
  height: 22px;
  font-size: 12px;
}

.name-input--compact .name-input__btn {
  width: 20px;
  height: 20px;
  flex-basis: 20px;
}
</style>
