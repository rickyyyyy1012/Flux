<script setup lang="ts">
withDefaults(defineProps<{ playing?: boolean }>(), { playing: false })
</script>

<template>
  <span class="eq" :class="{ 'eq--playing': playing }" aria-hidden="true">
    <span class="eq__bar" />
    <span class="eq__bar" />
    <span class="eq__bar" />
  </span>
</template>

<style scoped>
.eq {
  display: inline-flex;
  align-items: flex-end;
  justify-content: center;
  gap: 2.5px;
  width: 14px;
  height: 13px;
  vertical-align: middle;
}

/* Transform only: animating height forced a layout on every frame. */
.eq__bar {
  width: 2.5px;
  height: 13px;
  border-radius: 999px;
  background: var(--accent);
  box-shadow: 0 0 6px var(--accent-glow);
  transform-origin: bottom;
  transform: scaleY(var(--eq-min, 0.3));
  animation: eq-bounce 0.9s ease-in-out infinite;
  animation-play-state: paused;
}

.eq__bar:nth-child(1) {
  --eq-min: 0.23;
  animation-delay: -0.6s;
}

.eq__bar:nth-child(2) {
  --eq-min: 0.85;
  animation-delay: -var(--motion-base);
}

.eq__bar:nth-child(3) {
  --eq-min: 0.54;
  animation-delay: -0.45s;
}

.eq--playing .eq__bar {
  animation-play-state: running;
}

@keyframes eq-bounce {
  0%,
  100% {
    transform: scaleY(var(--eq-min, 0.3));
    opacity: 0.75;
  }
  50% {
    transform: scaleY(1);
    opacity: 1;
  }
}
</style>
