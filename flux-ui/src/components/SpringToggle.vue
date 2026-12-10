<script setup lang="ts">
const props = withDefaults(
  defineProps<{ modelValue: boolean; disabled?: boolean; label?: string }>(),
  { disabled: false, label: '' },
)

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

function toggle(): void {
  if (props.disabled) return
  emit('update:modelValue', !props.modelValue)
}
</script>

<template>
  <button
    class="toggle"
    :class="{ 'toggle--on': modelValue }"
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="label || undefined"
    :disabled="disabled"
    @click="toggle"
  >
    <span class="toggle__thumb" />
  </button>
</template>

<style scoped>
.toggle {
  position: relative;
  width: 46px;
  height: 26px;
  flex: 0 0 46px;
  padding: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid var(--border-hairline-strong);
  transition:
    background var(--motion-base) var(--flux-ease),
    border-color var(--motion-base) var(--flux-ease),
    box-shadow var(--motion-base) var(--flux-ease);
}

.toggle:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.15);
}

.toggle--on {
  background: var(--accent);
  border-color: transparent;
  box-shadow:
    0 0 0 4px var(--accent-soft),
    0 6px 18px -8px var(--accent-glow);
}

.toggle--on:hover:not(:disabled) {
  background: var(--accent);
  filter: brightness(1.06);
}

.toggle__thumb {
  position: absolute;
  top: 50%;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  transform: translateY(-50%);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
  transition: transform var(--motion-base) var(--flux-ease);
}

.toggle--on .toggle__thumb {
  transform: translate(20px, -50%);
}

.toggle:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
