<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 18 })
</script>

<template>
  <svg
    class="flux-mark"
    :width="size"
    :height="size"
    viewBox="0 0 28 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path d="M9.2 4.4h5.1L11 27.6H5.9z" fill="currentColor" opacity="0.55" />
    <path d="M16.9 4.4h5.1L18.7 27.6h-5.1z" fill="currentColor" />
  </svg>
</template>

<style scoped>
.flux-mark {
  display: block;
  flex: 0 0 auto;
}
</style>
