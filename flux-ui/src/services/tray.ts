/**
 * Tray behaviour in the UI.
 *
 * The host owns the tray icon. Its player rows send the same bridge messages
 * that a click in the app sends, and these listeners hand them to the player
 * store. The host also tells the UI when the window went to the tray, so the
 * one-time hint can appear.
 */

import { ref } from 'vue'

import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'
import { onHostMessage } from './ipc'

/** True while the one-time "still running" hint is on screen. */
export const trayHint = ref(false)

let started = false
let hideTimer: number | undefined

export function dismissTrayHint(): void {
  window.clearTimeout(hideTimer)
  trayHint.value = false
}

export function startTrayCommands(): void {
  if (started) return
  started = true

  const player = usePlayerStore()
  const settings = useSettingsStore()

  onHostMessage((message) => {
    switch (message.type) {
      case 'player:toggle':
        void player.toggle()
        break
      case 'player:next':
        void player.next()
        break
      case 'player:previous':
        void player.previous()
        break
      case 'window:hiddenToTray':
        // Once per install, kept in the settings store.
        if (settings.trayHintShown) break
        settings.trayHintShown = true
        trayHint.value = true
        window.clearTimeout(hideTimer)
        hideTimer = window.setTimeout(dismissTrayHint, 12_000)
        break
    }
  })
}
