import { defineStore } from 'pinia'
import { ref } from 'vue'

/** Small shared UI state: the Ctrl+K box, the queue, the lyrics views, the guide and the toast. */
export const useUiStore = defineStore('ui', () => {
  const paletteOpen = ref(false)
  const queueOpen = ref(false)
  const guideOpen = ref(false)
  /** The lyrics panel above the player bar. */
  const lyricsOpen = ref(false)
  /** The full-screen lyrics view over the app. */
  const lyricsFull = ref(false)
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
    // Both panels sit in the same corner, so only one is open at a time.
    if (queueOpen.value) lyricsOpen.value = false
  }

  function closeQueue(): void {
    queueOpen.value = false
  }

  function toggleLyrics(): void {
    lyricsOpen.value = !lyricsOpen.value
    if (lyricsOpen.value) {
      queueOpen.value = false
    } else {
      lyricsFull.value = false
    }
  }

  function closeLyrics(): void {
    lyricsOpen.value = false
    lyricsFull.value = false
  }

  function openLyricsFull(): void {
    if (!lyricsOpen.value) lyricsOpen.value = true
    lyricsFull.value = true
  }

  function closeLyricsFull(): void {
    lyricsFull.value = false
  }

  function toggleLyricsFull(): void {
    if (lyricsFull.value) closeLyricsFull()
    else openLyricsFull()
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
    lyricsOpen,
    lyricsFull,
    toast,
    openPalette,
    closePalette,
    togglePalette,
    toggleQueue,
    closeQueue,
    toggleLyrics,
    closeLyrics,
    openLyricsFull,
    closeLyricsFull,
    toggleLyricsFull,
    openGuide,
    closeGuide,
    showToast,
  }
})
