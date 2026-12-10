import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

import { ACCENT_VARS, accentTokens, normalizeAccent } from '@/utils/accent'

export type ThemeId =
  | 'obsidian'
  | 'midnight'
  | 'oled'
  | 'nordic'
  | 'amethyst'
  | 'emerald'
  | 'amber'
  | 'rose'

export interface ThemeDefinition {
  id: ThemeId
  name: string
  tagline: string
  base: string
  accent: string
}

/** Palette previews for the Settings theme grid. */
export const THEMES: ThemeDefinition[] = [
  { id: 'obsidian', name: 'Obsidian', tagline: 'Deep carbon · crimson', base: '#090A0F', accent: '#FA2D48' },
  { id: 'midnight', name: 'Midnight', tagline: 'Navy · cobalt', base: '#070B14', accent: '#3B82F6' },
  { id: 'oled', name: 'OLED Black', tagline: 'True black · white', base: '#000000', accent: '#FA2D48' },
  { id: 'nordic', name: 'Nordic Frost', tagline: 'Slate · ice cyan', base: '#12161F', accent: '#38BDF8' },
  { id: 'amethyst', name: 'Amethyst', tagline: 'Plum · violet', base: '#0D0914', accent: '#A855F7' },
  { id: 'emerald', name: 'Emerald', tagline: 'Forest · mint', base: '#08110E', accent: '#10B981' },
  { id: 'amber', name: 'Amber Vinyl', tagline: 'Espresso · gold', base: '#120D09', accent: '#F59E0B' },
  { id: 'rose', name: 'Rose Quartz', tagline: 'Burgundy · rose', base: '#130A0E', accent: '#F43F5E' },
]

export type CoverSize = 200 | 500

const STORAGE_KEY = 'flux:settings'

interface PersistedSettings {
  theme: ThemeId
  dynamicGlow: boolean
  reducedMotion: boolean
  autoplaySimilar: boolean
  gaplessPreload: boolean
  coverSize: CoverSize
  discordPresence: boolean
  accent: string | null
}

const DEFAULTS: PersistedSettings = {
  theme: 'obsidian',
  dynamicGlow: true,
  reducedMotion: false,
  autoplaySimilar: false,
  gaplessPreload: true,
  coverSize: 200,
  discordPresence: false,
  accent: null,
}

function isTheme(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value)
}

function readStored(): PersistedSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULTS }
    const parsed = JSON.parse(raw) as Partial<PersistedSettings>
    return {
      theme: isTheme(parsed.theme) ? parsed.theme : DEFAULTS.theme,
      dynamicGlow: typeof parsed.dynamicGlow === 'boolean' ? parsed.dynamicGlow : DEFAULTS.dynamicGlow,
      reducedMotion:
        typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : DEFAULTS.reducedMotion,
      autoplaySimilar:
        typeof parsed.autoplaySimilar === 'boolean'
          ? parsed.autoplaySimilar
          : DEFAULTS.autoplaySimilar,
      gaplessPreload:
        typeof parsed.gaplessPreload === 'boolean' ? parsed.gaplessPreload : DEFAULTS.gaplessPreload,
      coverSize: parsed.coverSize === 500 ? 500 : 200,
      discordPresence:
        typeof parsed.discordPresence === 'boolean'
          ? parsed.discordPresence
          : DEFAULTS.discordPresence,
      accent: normalizeAccent(parsed.accent),
    }
  } catch {
    return { ...DEFAULTS }
  }
}

export const useSettingsStore = defineStore('settings', () => {
  const stored = readStored()

  const theme = ref<ThemeId>(stored.theme)
  const dynamicGlow = ref(stored.dynamicGlow)
  const reducedMotion = ref(stored.reducedMotion)
  const autoplaySimilar = ref(stored.autoplaySimilar)
  const gaplessPreload = ref(stored.gaplessPreload)
  const coverSize = ref<CoverSize>(stored.coverSize)
  const discordPresence = ref(stored.discordPresence)
  /** A custom accent in `#rrggbb`; null follows the theme accent. */
  const accent = ref<string | null>(stored.accent)

  const activeTheme = computed(
    () => THEMES.find((item) => item.id === theme.value) ?? THEMES[0],
  )

  function setTheme(next: ThemeId): void {
    if (isTheme(next)) theme.value = next
  }

  function setAccent(next: string): void {
    const hex = normalizeAccent(next)
    if (hex) accent.value = hex
  }

  function resetAccent(): void {
    accent.value = null
  }

  function apply(): void {
    const root = document.documentElement
    root.dataset.theme = theme.value
    root.classList.toggle('reduce-motion', reducedMotion.value)
    const tokens = accent.value ? accentTokens(accent.value) : null
    for (const name of ACCENT_VARS) {
      if (tokens) root.style.setProperty(name, tokens[name])
      else root.style.removeProperty(name)
    }
  }

  function persist(): void {
    const snapshot: PersistedSettings = {
      theme: theme.value,
      dynamicGlow: dynamicGlow.value,
      reducedMotion: reducedMotion.value,
      autoplaySimilar: autoplaySimilar.value,
      gaplessPreload: gaplessPreload.value,
      coverSize: coverSize.value,
      discordPresence: discordPresence.value,
      accent: accent.value,
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
    } catch {
      // Storage can be unavailable; the session keeps working in memory.
    }
  }

  watch([theme, reducedMotion, accent], apply, { immediate: true })
  watch(
    [
      theme,
      dynamicGlow,
      reducedMotion,
      autoplaySimilar,
      gaplessPreload,
      coverSize,
      discordPresence,
      accent,
    ],
    persist,
  )

  return {
    theme,
    dynamicGlow,
    reducedMotion,
    autoplaySimilar,
    gaplessPreload,
    coverSize,
    discordPresence,
    accent,
    activeTheme,
    setTheme,
    setAccent,
    resetAccent,
  }
})
