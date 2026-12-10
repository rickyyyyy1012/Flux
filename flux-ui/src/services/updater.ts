/**
 * Update checks and downloads, driven by the native host.
 *
 * The host reads GitHub Releases and streams the installer; this service only
 * decides when to ask, what to show and which version the user hid. Nothing is
 * installed without a click. A failed check stays quiet unless the user asked
 * for it from Settings.
 */

import { reactive, watch } from 'vue'

import { t } from '@/i18n'
import { isHost, onHostMessage, postToHost } from '@/services/ipc'
import { useSettingsStore } from '@/stores/settings'

export type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'installing'

export interface UpdaterState {
  phase: UpdatePhase
  version: string | null
  percent: number
  error: string | null
  /** A short line for Settings; a key, so it follows a language change. */
  feedback: { key: string; params?: Record<string, string | number> } | null
  /** True while the check that is running came from Settings. */
  manual: boolean
}

export const updater = reactive<UpdaterState>({
  phase: 'idle',
  version: null,
  percent: 0,
  error: null,
  feedback: null,
  manual: false,
})

const START_DELAY_MS = 4_000
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000

let started = false
let checkTimer: number | undefined

export function startUpdater(): void {
  if (started || !isHost) return
  started = true

  const settings = useSettingsStore()
  onHostMessage(handleHostMessage)

  if (settings.autoUpdateCheck) {
    window.setTimeout(() => checkForUpdates(false), START_DELAY_MS)
  }

  // One timer for the whole session; the switch is checked when it fires.
  window.setInterval(() => {
    if (!settings.autoUpdateCheck) return
    if (updater.phase !== 'idle') return
    checkForUpdates(false)
  }, CHECK_INTERVAL_MS)

  // Turning the switch on feels broken if nothing happens, so ask at once.
  watch(
    () => settings.autoUpdateCheck,
    (enabled) => {
      if (enabled && updater.phase === 'idle') checkForUpdates(false)
    },
  )
}

/** Ask the host to read the feed. Manual checks report the result in Settings. */
export function checkForUpdates(manual: boolean): void {
  if (!isHost) return
  if (updater.phase === 'downloading' || updater.phase === 'installing') return
  if (updater.phase === 'checking') return
  if (!manual && updater.phase === 'available') return

  updater.manual = manual
  updater.phase = 'checking'
  updater.error = null
  if (manual) updater.feedback = null
  postToHost('update:check', { manual })

  // A reply should arrive in seconds; never leave the button disabled.
  window.clearTimeout(checkTimer)
  checkTimer = window.setTimeout(() => {
    if (updater.phase !== 'checking') return
    updater.phase = 'idle'
    if (updater.manual) updater.feedback = { key: 'Could not check for updates.' }
  }, 30_000)
}

export function downloadUpdate(): void {
  if (!isHost || updater.phase !== 'available') return
  updater.phase = 'downloading'
  updater.percent = 0
  updater.error = null
  postToHost('update:download')
}

export function installUpdate(): void {
  if (!isHost || updater.phase !== 'ready') return
  updater.phase = 'installing'
  updater.error = null
  postToHost('update:install')
}

/** Later: this version stays quiet until a newer one appears. */
export function dismissUpdate(): void {
  const settings = useSettingsStore()
  if (updater.version) settings.skippedUpdateVersion = updater.version
  updater.phase = 'idle'
  updater.error = null
}

function handleHostMessage(message: { type: string; payload?: unknown }): void {
  if (
    message.type === 'update:available' ||
    message.type === 'update:none' ||
    message.type === 'update:error'
  ) {
    window.clearTimeout(checkTimer)
  }

  switch (message.type) {
    case 'update:available': {
      const payload = message.payload as
        | { version?: string; manual?: boolean }
        | undefined
      const version = payload?.version
      if (!version) return

      const settings = useSettingsStore()
      const manual = Boolean(payload?.manual)
      updater.version = version
      updater.percent = 0
      updater.error = null
      updater.manual = manual

      if (!manual && settings.skippedUpdateVersion === version) {
        updater.phase = 'idle'
        return
      }

      updater.phase = 'available'
      updater.feedback = manual
        ? { key: 'Flux {version} is ready to download.', params: { version } }
        : null
      return
    }

    case 'update:none':
      updater.phase = 'idle'
      updater.feedback = updater.manual ? { key: 'Flux is up to date.' } : null
      return

    case 'update:error':
      updater.phase = 'idle'
      updater.feedback = updater.manual ? { key: 'Could not check for updates.' } : null
      return

    case 'update:progress': {
      const payload = message.payload as
        | { received?: number; total?: number; percent?: number }
        | undefined
      updater.phase = 'downloading'
      updater.percent =
        typeof payload?.percent === 'number' && Number.isFinite(payload.percent)
          ? Math.min(100, Math.max(0, payload.percent))
          : 0
      return
    }

    case 'update:downloaded':
      updater.phase = 'ready'
      updater.percent = 100
      updater.error = null
      return

    case 'update:downloadFailed':
      updater.phase = 'available'
      updater.error = t('The download failed. Try again.')
      return

    case 'update:installFailed':
      updater.phase = 'ready'
      updater.error = t('The installer could not start.')
      return

    case 'update:installing':
      updater.phase = 'installing'
      return
  }
}
