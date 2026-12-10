<script setup lang="ts">
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: number
    max: number
    label: string
    disabled?: boolean
  }>(),
  { disabled: false },
)

const emit = defineEmits<{
  input: [value: number]
  change: [value: number]
}>()

const root = ref<HTMLElement | null>(null)
const dragging = ref(false)

const percent = computed(() => {
  if (!props.max || props.max <= 0) return 0
  return Math.min(100, Math.max(0, (props.modelValue / props.max) * 100))
})

function valueAt(event: PointerEvent): number {
  const element = root.value
  if (!element || props.max <= 0) return 0
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0) return 0
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
  return Math.round(ratio * props.max)
}

function onPointerDown(event: PointerEvent): void {
  if (props.disabled) return
  dragging.value = true
  root.value?.setPointerCapture(event.pointerId)
  emit('input', valueAt(event))
}

function onPointerMove(event: PointerEvent): void {
  if (!dragging.value) return
  emit('input', valueAt(event))
}

function onPointerUp(event: PointerEvent): void {
  if (!dragging.value) return
  dragging.value = false
  if (root.value?.hasPointerCapture(event.pointerId)) {
    root.value.releasePointerCapture(event.pointerId)
  }
  emit('change', valueAt(event))
}

function nudge(ratio: number): void {
  if (props.disabled) return
  const step = Math.max(1, props.max * ratio)
  const next = Math.min(props.max, Math.max(0, props.modelValue + step))
  emit('input', next)
  emit('change', next)
}
</script>

<template>
  <div
    ref="root"
    class="bar"
    :class="{ 'bar--dragging': dragging, 'bar--disabled': disabled }"
    role="slider"
    :aria-label="label"
    aria-valuemin="0"
    :aria-valuemax="max"
    :aria-valuenow="Math.round(modelValue)"
    :tabindex="disabled ? -1 : 0"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @keydown.left.prevent="nudge(-0.02)"
    @keydown.right.prevent="nudge(0.02)"
    @keydown.home.prevent="nudge(-1)"
    @keydown.end.prevent="nudge(1)"
  >
    <div class="bar__track">
      <div class="bar__fill" :style="{ width: `${percent}%` }" />
    </div>
    <div class="bar__thumb" :style="{ left: `${percent}%` }" />
  </div>
</template>

<style scoped>
.bar {
  position: relative;
  display: flex;
  align-items: center;
  height: 16px;
  touch-action: none;
  cursor: pointer;
  outline: none;
}

.bar__track {
  position: relative;
  width: 100%;
  height: 3px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  overflow: hidden;
  transition: height var(--motion-quick) ease;
}

.bar__fill {
  height: 100%;
  border-radius: 999px;
  background: var(--accent);
  transition: background var(--motion-quick) ease;
}

.bar__thumb {
  position: absolute;
  top: 50%;
  width: 10px;
  height: 10px;
  margin: 0;
  border-radius: 50%;
  background: #fff;
  transform: translate(-50%, -50%);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--motion-quick) ease;
  will-change: left;
}

.bar:hover .bar__thumb,
.bar:focus-visible .bar__thumb,
.bar--dragging .bar__thumb {
  opacity: 1;
}

.bar:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 4px;
  border-radius: 999px;
}

.bar:hover .bar__fill,
.bar:focus-visible .bar__fill {
  background: #fff;
}

.bar--dragging .bar__fill {
  background: var(--accent);
}

.bar--dragging .bar__thumb {
  opacity: 1;
}

.bar--disabled {
  cursor: default;
  opacity: 0.5;
}

.bar--disabled .bar__thumb {
  opacity: 0;
}
</style>
