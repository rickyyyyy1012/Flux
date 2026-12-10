import { defineStore } from 'pinia'
import { ref } from 'vue'

/** Small shared UI state: the Ctrl+K box, the queue panel and the shortcut toast. */
export const useUiStore = defineStore('ui', () => {
  const paletteOpen = ref(false)
  const queueOpen = ref(false)
  const toast = ref<string | null>(null)
  let toastTimer: number | undefined

  function openPalette(): void {
    paletteOpen.value = true
  }

  function closePalette(): void {
    paletteOpen.value = false
  }

  function togglePalette(): void {
    paletteOpen.value = !paletteOpen.value
  }

  function toggleQueue(): void {
    queueOpen.value = !queueOpen.value
  }

  function closeQueue(): void {
    queueOpen.value = false
  }

  function showToast(text: string): void {
    toast.value = text
    window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => (toast.value = null), 1400)
  }

  return {
    paletteOpen,
    queueOpen,
    toast,
    openPalette,
    closePalette,
    togglePalette,
    toggleQueue,
    closeQueue,
    showToast,
  }
})
