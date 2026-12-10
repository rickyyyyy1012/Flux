import { createPinia } from 'pinia'
import { createApp } from 'vue'

import '@/styles/themes.css'
import '@/styles/base.css'

import MiniPlayer from './MiniPlayer.vue'
import { isLocale, setLocale } from '@/i18n'
import { onHostMessage, postToHost } from '@/services/ipc'
import { THEMES, useSettingsStore } from '@/stores/settings'
import { useMiniPlayerStore, type MiniPlayerState } from '@/stores/miniPlayer'
import { ACCENT_VARS, accentTokens, normalizeAccent } from '@/utils/accent'

/**
 * Entry for the thin window. It shares the theme, the language and the small
 * display store, but it never starts MusicKit or the full app: all playback
 * lives in the main window.
 */
const app = createApp(MiniPlayer)
const pinia = createPinia()
app.use(pinia)

// Applies the saved theme, accent and language before the first paint.
useSettingsStore()

const mini = useMiniPlayerStore()

onHostMessage((message) => {
  if (message.type !== 'mini:state') return
  mini.apply(message.payload as MiniPlayerState | null)
})

// The main window saves settings in localStorage; this window shares the
// origin, so a theme or accent change there arrives here without a reload.
window.addEventListener('storage', (event) => {
  if (event.key === 'flux:settings') applyAppearance(event.newValue)
})

function applyAppearance(raw: string | null): void {
  if (!raw) return
  try {
    const saved = JSON.parse(raw) as {
      theme?: unknown
      accent?: unknown
      locale?: unknown
      reducedMotion?: unknown
    }
    const root = document.documentElement

    if (typeof saved.theme === 'string' && THEMES.some((theme) => theme.id === saved.theme)) {
      root.dataset.theme = saved.theme
    }

    const accent = normalizeAccent(saved.accent)
    if (accent) {
      const tokens = accentTokens(accent)
      for (const name of ACCENT_VARS) root.style.setProperty(name, tokens[name])
    } else {
      for (const name of ACCENT_VARS) root.style.removeProperty(name)
    }

    root.classList.toggle('reduce-motion', saved.reducedMotion === true)
    if (isLocale(saved.locale)) setLocale(saved.locale)
  } catch {
    // A broken saved value leaves the current look in place.
  }
}

app.mount('#app')
postToHost('mini:ready')
