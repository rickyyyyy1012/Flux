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

.eq__bar {
  width: 2.5px;
  border-radius: 999px;
  background: var(--accent);
  box-shadow: 0 0 6px var(--accent-glow);
  height: 4px;
  animation: eq-bounce 0.9s ease-in-out infinite;
  animation-play-state: paused;
}

.eq__bar:nth-child(1) {
  animation-delay: -0.6s;
}

.eq__bar:nth-child(2) {
  animation-delay: -0.2s;
  height: 11px;
}

.eq__bar:nth-child(3) {
  animation-delay: -0.45s;
  height: 7px;
}

.eq--playing .eq__bar {
  animation-play-state: running;
}

@keyframes eq-bounce {
  0%,
  100% {
    height: 3px;
    opacity: 0.75;
  }
  50% {
    height: 13px;
    opacity: 1;
  }
}
</style>
