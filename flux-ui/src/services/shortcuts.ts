import { t } from '@/i18n'
import { usePlayerStore } from '@/stores/player'
import { useUiStore } from '@/stores/ui'
import { formatDuration } from '@/utils/format'

/**
 * One keyboard listener for the whole window. Settings shows the same list.
 * A shortcut never fires while a text field has focus.
 */

export interface ShortcutHelp {
  keys: string[]
  action: string
}

export const SHORTCUTS: ShortcutHelp[] = [
  { keys: ['Space'], action: 'Play or pause' },
  { keys: ['←', '→'], action: 'Back 5 seconds / forward 5 seconds' },
  { keys: ['Shift', '←/→'], action: 'Back 30 seconds / forward 30 seconds' },
  { keys: ['↑', '↓'], action: 'Volume up / down' },
  { keys: ['Ctrl', '→'], action: 'Next track' },
  { keys: ['Ctrl', '←'], action: 'Previous track' },
  { keys: ['M'], action: 'Mute or unmute' },
  { keys: ['Ctrl', 'K'], action: 'Open the search box' },
  { keys: ['Ctrl', 'Shift', 'M'], action: 'Show or hide the mini player' },
  { keys: ['Esc'], action: 'Close the search box, the queue or the lyrics' },
]

const VOLUME_STEP = 0.05
const SEEK_STEP_MS = 5_000
const SEEK_LONG_MS = 30_000

let started = false

/** Typing in any field must not trigger a shortcut. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  if (!element) return false
  const tag = element.tagName?.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
  return element.isContentEditable === true
}

export function startGlobalShortcuts(): void {
  if (started) return
  started = true

  const player = usePlayerStore()
  const ui = useUiStore()

  window.addEventListener('keydown', (event) => {
    const key = event.key
    // Escape works from inside the box, so it is checked before the typing guard.
    if (key === 'Escape' && ui.paletteOpen) {
      event.preventDefault()
      ui.closePalette()
      return
    }

    // The welcome guide owns every key while it is open: Esc and Tab stay inside.
    if (ui.guideOpen) return

    // Full-screen lyrics close from any focus, and never touch a typed letter.
    if (key === 'Escape' && ui.lyricsFull) {
      event.preventDefault()
      ui.closeLyricsFull()
      return
    }

    if (isTypingTarget(event.target)) return

    // The lyrics panel closes from anywhere except from inside a name field.
    if (key === 'Escape' && ui.lyricsOpen && !isTypingTarget(event.target)) {
      event.preventDefault()
      ui.closeLyrics()
      return
    }

    // The queue panel closes from anywhere, including its own buttons, but never
    // while a name field is being edited: Esc there only cancels the edit.
    if (key === 'Escape' && ui.queueOpen && !isTypingTarget(event.target)) {
      event.preventDefault()
      ui.closeQueue()
      return
    }

    const ctrl = event.ctrlKey || event.metaKey

    if (ctrl && (key === 'k' || key === 'K')) {
      event.preventDefault()
      ui.togglePalette()
      return
    }

    // The open box owns its own arrow and Enter keys.
    if (ui.paletteOpen) return

    if (key === ' ' || key === 'Spacebar') {
      if (!player.hasQueue) return
      event.preventDefault()
      if (event.repeat) return
      ui.showToast(player.isPlaying ? t('Paused') : t('Playing'))
      void player.toggle()
      return
    }

    if (key === 'm' || key === 'M') {
      if (event.repeat) return
      event.preventDefault()
      player.toggleMute()
      ui.showToast(
        player.isMuted
          ? t('Muted')
          : t('Volume {percent}%', { percent: Math.round(player.volume * 100) }),
      )
      return
    }

    if (ctrl && key === 'ArrowRight') {
      event.preventDefault()
      if (!player.hasQueue) return
      void player.next()
      ui.showToast(t('Next track'))
      return
    }

    if (ctrl && key === 'ArrowLeft') {
      event.preventDefault()
      if (!player.hasQueue) return
      void player.previous()
      ui.showToast(t('Previous track'))
      return
    }

    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      if (!player.hasQueue || player.durationMs <= 0) return
      event.preventDefault()
      const step = event.shiftKey ? SEEK_LONG_MS : SEEK_STEP_MS
      const forward = key === 'ArrowRight'
      player.seekTo(player.positionMs + (forward ? step : -step))
      ui.showToast(
        forward
          ? t('Forward {seconds} s · {time}', {
              seconds: step / 1000,
              time: formatDuration(player.positionMs),
            })
          : t('Back {seconds} s · {time}', {
              seconds: step / 1000,
              time: formatDuration(player.positionMs),
            }),
      )
      return
    }

    if (key === 'ArrowUp' || key === 'ArrowDown') {
      event.preventDefault()
      const next = Math.min(1, Math.max(0, player.volume + (key === 'ArrowUp' ? VOLUME_STEP : -VOLUME_STEP)))
      player.setVolume(next)
      ui.showToast(t('Volume {percent}%', { percent: Math.round(next * 100) }))
    }
  })
}
