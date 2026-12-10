import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

import type { Track } from '@/types'
import { isLocale, setLocale, type Locale } from '@/i18n'
import { setErrorReportingEnabled } from '@/services/errors'
import { isHost } from '@/services/ipc'
import { setLibrarySongRating } from '@/services/ratings'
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

/** Crossfade lengths that the slider offers; 0 means off. */
export const CROSSFADE_OPTIONS = [0, 2, 4, 6, 8, 12] as const
export type CrossfadeSeconds = (typeof CROSSFADE_OPTIONS)[number]

/** One listen waiting for ListenBrainz, kept across restarts. */
export interface ListenBrainzListen {
  id: string
  artist: string
  title: string
  album: string
  durationMs: number
  listenedAt: number
}

export const LISTENBRAINZ_DEFAULT_SERVER = 'https://api.listenbrainz.org'

const STORAGE_KEY = 'flux:settings'

interface PersistedSettings {
  theme: ThemeId
  dynamicGlow: boolean
  reducedMotion: boolean
  autoplaySimilar: boolean
  gaplessPlayback: boolean
  crossfadeSeconds: CrossfadeSeconds
  autoUpdateCheck: boolean
  /** A version the user hid with Later; newer versions still show. */
  skippedUpdateVersion: string | null
  /** Old name, read once so a saved value survives the rename. */
  gaplessPreload?: boolean
  coverSize: CoverSize
  discordPresence: boolean
  accent: string | null
  /** The UI language, e.g. 'en' or 'de'. */
  locale: Locale
  /** True after the welcome guide is finished or skipped; it never shows again. */
  guideFinished: boolean
  /** Liked songs, newest first. Apple has no endpoint that lists ratings, so
   *  this saved list is what the Liked Songs page reads. */
  likes: Track[]
  /** Send UI error reports to the host and show the error notice. */
  errorReports: boolean
  /** True after the tray hint was shown once on this install. */
  trayHintShown: boolean
  /** Publish the current song to the Windows media controls. On by default. */
  showMediaControls: boolean
  /** Keep the thin player above other windows. On by default. */
  miniAlwaysOnTop: boolean
  /** ListenBrainz user token; never written to the log or the repository. */
  listenbrainzToken: string | null
  listenbrainzServer: string
  listenbrainzUsername: string | null
  listenbrainzScrobbling: boolean
  /** Failed or offline listens, sent again when the service answers. */
  listenbrainzQueue: ListenBrainzListen[]
}

const DEFAULTS: PersistedSettings = {
  theme: 'obsidian',
  dynamicGlow: true,
  reducedMotion: false,
  autoplaySimilar: false,
  gaplessPlayback: true,
  crossfadeSeconds: 0,
  autoUpdateCheck: true,
  skippedUpdateVersion: null,
  coverSize: 200,
  discordPresence: false,
  accent: null,
  locale: 'en',
  guideFinished: false,
  likes: [],
  errorReports: true,
  trayHintShown: false,
  showMediaControls: true,
  miniAlwaysOnTop: true,
  listenbrainzToken: null,
  listenbrainzServer: LISTENBRAINZ_DEFAULT_SERVER,
  listenbrainzUsername: null,
  // Switched on automatically after a token passes the connection test.
  listenbrainzScrobbling: false,
  listenbrainzQueue: [],
}

function isTheme(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value)
}

function isCrossfade(value: unknown): value is CrossfadeSeconds {
  return CROSSFADE_OPTIONS.includes(value as CrossfadeSeconds)
}

/** A plain dotted version, such as "1.1.0". */
function isVersion(value: unknown): value is string {
  return typeof value === 'string' && /^\d{1,4}(\.\d{1,4}){0,2}$/.test(value)
}

/** A stored token; empty text is the same as no token. */
function readSecret(value: unknown, max: number): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) return null
  return value.slice(0, max)
}

/** Only an http(s) address is a server; anything else falls back to the default. */
function normalizeServer(value: unknown): string {
  if (typeof value !== 'string') return LISTENBRAINZ_DEFAULT_SERVER
  const text = value.trim().replace(/\/+$/, '')
  if (!/^https?:\/\/[^\s]+$/i.test(text)) return LISTENBRAINZ_DEFAULT_SERVER
  return text.slice(0, 300)
}

/** Saved listens come from storage, so every field is checked. */
function readListens(value: unknown): ListenBrainzListen[] {
  if (!Array.isArray(value)) return []

  const result: ListenBrainzListen[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    if (typeof row.artist !== 'string' || typeof row.title !== 'string') continue
    if (row.artist.length === 0 || row.title.length === 0) continue
    if (typeof row.listenedAt !== 'number' || !Number.isFinite(row.listenedAt)) continue

    result.push({
      id: typeof row.id === 'string' && row.id ? row.id.slice(0, 80) : `saved-${result.length}`,
      artist: row.artist.slice(0, 300),
      title: row.title.slice(0, 300),
      album: typeof row.album === 'string' ? row.album.slice(0, 300) : '',
      durationMs:
        typeof row.durationMs === 'number' && Number.isFinite(row.durationMs)
          ? Math.max(0, Math.min(86_400_000, Math.round(row.durationMs)))
          : 0,
      listenedAt: Math.round(row.listenedAt),
    })
  }

  return result.slice(-500)
}

/** Saved likes come from storage, so every field is checked. */
function readLikes(value: unknown): Track[] {
  if (!Array.isArray(value)) return []
  const rows: Track[] = []
  for (const item of value) {
    const track = item as Partial<Track>
    if (typeof track?.id !== 'string' || typeof track.title !== 'string') continue
    rows.push({
      id: track.id,
      appleId: typeof track.appleId === 'string' ? track.appleId : undefined,
      title: track.title,
      artist: typeof track.artist === 'string' ? track.artist : '',
      album: typeof track.album === 'string' ? track.album : '',
      durationMs: typeof track.durationMs === 'number' ? track.durationMs : 0,
      hue: typeof track.hue === 'number' ? track.hue : 0,
      artworkUrl: typeof track.artworkUrl === 'string' ? track.artworkUrl : undefined,
    })
  }
  return rows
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
      gaplessPlayback:
        typeof parsed.gaplessPlayback === 'boolean'
          ? parsed.gaplessPlayback
          : typeof parsed.gaplessPreload === 'boolean'
            ? parsed.gaplessPreload
            : DEFAULTS.gaplessPlayback,
      crossfadeSeconds: isCrossfade(parsed.crossfadeSeconds)
        ? parsed.crossfadeSeconds
        : DEFAULTS.crossfadeSeconds,
      autoUpdateCheck:
        typeof parsed.autoUpdateCheck === 'boolean'
          ? parsed.autoUpdateCheck
          : DEFAULTS.autoUpdateCheck,
      skippedUpdateVersion: isVersion(parsed.skippedUpdateVersion)
        ? parsed.skippedUpdateVersion
        : null,
      coverSize: parsed.coverSize === 500 ? 500 : 200,
      discordPresence:
        typeof parsed.discordPresence === 'boolean'
          ? parsed.discordPresence
          : DEFAULTS.discordPresence,
      accent: normalizeAccent(parsed.accent),
      locale: isLocale(parsed.locale) ? parsed.locale : DEFAULTS.locale,
      guideFinished:
        typeof parsed.guideFinished === 'boolean' ? parsed.guideFinished : DEFAULTS.guideFinished,
      likes: readLikes(parsed.likes),
      errorReports:
        typeof parsed.errorReports === 'boolean' ? parsed.errorReports : DEFAULTS.errorReports,
      trayHintShown:
        typeof parsed.trayHintShown === 'boolean' ? parsed.trayHintShown : DEFAULTS.trayHintShown,
      showMediaControls:
        typeof parsed.showMediaControls === 'boolean'
          ? parsed.showMediaControls
          : DEFAULTS.showMediaControls,
      miniAlwaysOnTop:
        typeof parsed.miniAlwaysOnTop === 'boolean'
          ? parsed.miniAlwaysOnTop
          : DEFAULTS.miniAlwaysOnTop,
      listenbrainzToken: readSecret(parsed.listenbrainzToken, 500),
      listenbrainzServer: normalizeServer(parsed.listenbrainzServer),
      listenbrainzUsername: readSecret(parsed.listenbrainzUsername, 120),
      listenbrainzScrobbling:
        typeof parsed.listenbrainzScrobbling === 'boolean'
          ? parsed.listenbrainzScrobbling
          : DEFAULTS.listenbrainzScrobbling,
      listenbrainzQueue: readListens(parsed.listenbrainzQueue),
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
  const gaplessPlayback = ref(stored.gaplessPlayback)
  const crossfadeSeconds = ref<CrossfadeSeconds>(stored.crossfadeSeconds)
  const autoUpdateCheck = ref(stored.autoUpdateCheck)
  const skippedUpdateVersion = ref<string | null>(stored.skippedUpdateVersion)
  const coverSize = ref<CoverSize>(stored.coverSize)
  const discordPresence = ref(stored.discordPresence)
  /** A custom accent in `#rrggbb`; null follows the theme accent. */
  const accent = ref<string | null>(stored.accent)
  /** The UI language. The watcher below hands it to the i18n layer. */
  const locale = ref<Locale>(stored.locale)
  /** True after the welcome guide is finished or skipped. */
  const guideFinished = ref(stored.guideFinished)
  /** Liked songs, newest first. */
  const likes = ref<Track[]>(stored.likes)
  /** Send anonymous UI error reports to the host. On by default. */
  const errorReports = ref(stored.errorReports)
  /** True after the tray hint was shown once on this install. */
  const trayHintShown = ref(stored.trayHintShown)
  /** Publish the song to the Windows media controls. On by default. */
  const showMediaControls = ref(stored.showMediaControls)
  /** Keep the thin player above other windows. On by default. */
  const miniAlwaysOnTop = ref(stored.miniAlwaysOnTop)
  const listenbrainzToken = ref<string | null>(stored.listenbrainzToken)
  const listenbrainzServer = ref(stored.listenbrainzServer)
  const listenbrainzUsername = ref<string | null>(stored.listenbrainzUsername)
  /** Send the played tracks to ListenBrainz. On until the user turns it off. */
  const listenbrainzScrobbling = ref(stored.listenbrainzScrobbling)
  const listenbrainzQueue = ref<ListenBrainzListen[]>(stored.listenbrainzQueue)

  function isLiked(track: Track): boolean {
    return likes.value.some(
      (item) => item.id === track.id || (Boolean(track.appleId) && item.appleId === track.appleId),
    )
  }

  /**
   * Adds or removes a like and returns the new state. The saved list is the
   * source of truth, because Apple Music has no endpoint that lists ratings.
   * A matching rating is also sent to Apple when the desktop host runs with a
   * real account; the demo keeps likes in this browser only.
   */
  function toggleLike(track: Track): boolean {
    const at = likes.value.findIndex(
      (item) => item.id === track.id || (Boolean(track.appleId) && item.appleId === track.appleId),
    )
    const next = at < 0
    // A new array, so the save watcher sees the change.
    likes.value =
      at >= 0 ? likes.value.filter((_item, index) => index !== at) : [track, ...likes.value]
    if (isHost) void setLibrarySongRating(track.id, next)
    return next
  }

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

  function setLanguage(next: Locale): void {
    if (isLocale(next)) locale.value = next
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
      gaplessPlayback: gaplessPlayback.value,
      crossfadeSeconds: crossfadeSeconds.value,
      autoUpdateCheck: autoUpdateCheck.value,
      skippedUpdateVersion: skippedUpdateVersion.value,
      coverSize: coverSize.value,
      discordPresence: discordPresence.value,
      accent: accent.value,
      locale: locale.value,
      guideFinished: guideFinished.value,
      likes: likes.value,
      errorReports: errorReports.value,
      trayHintShown: trayHintShown.value,
      showMediaControls: showMediaControls.value,
      miniAlwaysOnTop: miniAlwaysOnTop.value,
      listenbrainzToken: listenbrainzToken.value,
      listenbrainzServer: listenbrainzServer.value,
      listenbrainzUsername: listenbrainzUsername.value,
      listenbrainzScrobbling: listenbrainzScrobbling.value,
      listenbrainzQueue: listenbrainzQueue.value,
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
    } catch {
      // Storage can be unavailable; the session keeps working in memory.
    }
  }

  watch([theme, reducedMotion, accent], apply, { immediate: true })
  watch(locale, setLocale, { immediate: true })
  watch(errorReports, setErrorReportingEnabled, { immediate: true })
  watch(
    [
      theme,
      dynamicGlow,
      reducedMotion,
      autoplaySimilar,
      gaplessPlayback,
      crossfadeSeconds,
      autoUpdateCheck,
      skippedUpdateVersion,
      coverSize,
      discordPresence,
      accent,
      locale,
      guideFinished,
      likes,
      errorReports,
      trayHintShown,
      showMediaControls,
      miniAlwaysOnTop,
      listenbrainzToken,
      listenbrainzServer,
      listenbrainzUsername,
      listenbrainzScrobbling,
    ],
    persist,
  )
  // Queued listens are edited in place, so this watch looks inside the array.
  watch(listenbrainzQueue, persist, { deep: true })

  return {
    theme,
    dynamicGlow,
    reducedMotion,
    autoplaySimilar,
    gaplessPlayback,
    crossfadeSeconds,
    autoUpdateCheck,
    skippedUpdateVersion,
    coverSize,
    discordPresence,
    accent,
    activeTheme,
    locale,
    guideFinished,
    likes,
    errorReports,
    trayHintShown,
    showMediaControls,
    miniAlwaysOnTop,
    listenbrainzToken,
    listenbrainzServer,
    listenbrainzUsername,
    listenbrainzScrobbling,
    listenbrainzQueue,
    setTheme,
    setAccent,
    resetAccent,
    setLanguage,
    isLiked,
    toggleLike,
  }
})
