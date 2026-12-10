import { defineStore } from 'pinia'
import { ref } from 'vue'

/** Small shared UI state: the Ctrl+K box, the queue panel, the guide and the toast. */
export const useUiStore = defineStore('ui', () => {
  const paletteOpen = ref(false)
  const queueOpen = ref(false)
  const guideOpen = ref(false)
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

  function openGuide(): void {
    guideOpen.value = true
  }

  function closeGuide(): void {
    guideOpen.value = false
  }

  function showToast(text: string): void {
    toast.value = text
    window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => (toast.value = null), 1400)
  }

  return {
    paletteOpen,
    queueOpen,
    guideOpen,
    toast,
    openPalette,
    closePalette,
    togglePalette,
    toggleQueue,
    closeQueue,
    openGuide,
    closeGuide,
    showToast,
  }
})
