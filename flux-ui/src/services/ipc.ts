/**
 * JSON bridge to the C# host (WebView2 WebMessageReceived / PostWebMessageAsJson).
 * Everything degrades to a no-op when the UI runs in a normal browser.
 */

export interface SessionSnapshot {
  musicUserToken: string | null
  storefront: string | null
  savedAt: string | null
}

export interface AppInfo {
  mode: 'debug' | 'release'
  version: string
  app?: string
  dotnet?: string
  webview2?: string
  os?: string
}

export interface DeveloperTokenPayload {
  token: string | null
  expiresAt: string | null
  error?: string | null
}

export interface WindowSettings {
  closeToTray: boolean
  startMinimized: boolean
  startWithWindows: boolean
}

export type WindowSettingKey = 'closeToTray' | 'startMinimized' | 'startWithWindows'

export interface Diagnostics {
  version: string
  os: string
  logPath: string
  logFile?: string
  lines: string[]
}

type HostMessage =
  | { type: 'host:ready'; payload?: { mode: 'debug' | 'release'; version: string } }
  | { type: 'session:restored'; payload: SessionSnapshot }
  | { type: 'session:saved'; payload: { ok: boolean; savedAt: string | null } }
  | { type: 'session:cleared'; payload?: { ok: boolean } }
  | { type: 'developerToken'; payload: DeveloperTokenPayload }
  | { type: 'app:info'; payload: { mode: 'debug' | 'release'; version: string } }
  | { type: 'logs:diagnostics'; payload: Diagnostics }
  | { type: 'clipboard:written'; payload: { ok: boolean } }
  | { type: 'window:settings'; payload: WindowSettings }
  | { type: 'window:hiddenToTray' }
  | { type: string; payload?: unknown }

interface WebView2Host {
  postMessage: (message: unknown) => void
  addEventListener: (type: 'message', listener: (event: MessageEvent) => void) => void
  removeEventListener: (type: 'message', listener: (event: MessageEvent) => void) => void
}

interface ChromeBridge {
  webview?: WebView2Host
}

function bridge(): WebView2Host | null {
  const chrome = (window as Window & { chrome?: ChromeBridge }).chrome
  return chrome?.webview ?? null
}

export const isHost = Boolean(bridge())

type Listener = (message: HostMessage) => void

const listeners = new Set<Listener>()

/** Latest developer token the host pushed, used by the MusicKit service. */
let hostDeveloperToken: DeveloperTokenPayload | null = null

/** Latest app version the host reported, for error reports. */
let hostVersion: string | null = null

bridge()?.addEventListener('message', (event: MessageEvent) => {
  const data = event.data as HostMessage | undefined
  if (!data || typeof data.type !== 'string') return
  if (data.type === 'developerToken') {
    hostDeveloperToken = (data.payload as DeveloperTokenPayload) ?? null
  }
  if (data.type === 'host:ready' || data.type === 'app:info') {
    const payload = data.payload as { version?: string } | undefined
    if (payload?.version) hostVersion = payload.version
  }
  for (const listener of listeners) listener(data)
})

export function cachedAppVersion(): string {
  return hostVersion ?? '1.1.0'
}

export function cachedDeveloperToken(): string | null {
  const payload = hostDeveloperToken
  if (!payload?.token) return null
  if (payload.expiresAt && new Date(payload.expiresAt).getTime() - 60_000 < Date.now()) return null
  return payload.token
}

/** Ask the native host for its MusicKit developer token (fetched from music.apple.com). */
export function requestDeveloperToken(timeoutMs = 25_000): Promise<DeveloperTokenPayload | null> {
  if (!isHost) return Promise.resolve(null)

  return new Promise((resolve) => {
    let done = false
    const finish = (value: DeveloperTokenPayload | null) => {
      if (done) return
      done = true
      off()
      window.clearTimeout(timer)
      resolve(value)
    }
    const off = onHostMessage((message) => {
      if (message.type === 'developerToken') {
        finish((message.payload as DeveloperTokenPayload) ?? null)
      }
    })
    const timer = window.setTimeout(() => finish(null), timeoutMs)

    postToHost('auth:token')
  })
}

export function onHostMessage(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function postToHost(type: string, payload?: unknown): void {
  bridge()?.postMessage({ type, payload })
}

export function saveSession(snapshot: Partial<SessionSnapshot>): void {
  if (!snapshot.musicUserToken) {
    postToHost('session:clear')
    return
  }
  postToHost('session:save', {
    musicUserToken: snapshot.musicUserToken,
    storefront: snapshot.storefront ?? null,
  })
}

export function clearSession(): void {
  postToHost('session:clear')
}

/** Saves the session and waits for the host to confirm the encrypted write. */
export function saveSessionAndWait(
  snapshot: Partial<SessionSnapshot>,
  timeoutMs = 4000,
): Promise<boolean> {
  if (!isHost) return Promise.resolve(false)
  if (!snapshot.musicUserToken) {
    clearSession()
    return Promise.resolve(false)
  }

  return new Promise((resolve) => {
    let done = false
    const finish = (value: boolean) => {
      if (done) return
      done = true
      off()
      window.clearTimeout(timer)
      resolve(value)
    }
    const off = onHostMessage((message) => {
      if (message.type !== 'session:saved') return
      const payload = message.payload as { ok?: boolean } | undefined
      finish(Boolean(payload?.ok))
    })
    const timer = window.setTimeout(() => finish(false), timeoutMs)

    saveSession(snapshot)
  })
}

/** Ask the native host for the persisted MusicKit session. */
export function requestSession(timeoutMs = 1500): Promise<SessionSnapshot | null> {
  if (!isHost) return Promise.resolve(null)

  return new Promise((resolve) => {
    let done = false
    const finish = (value: SessionSnapshot | null) => {
      if (done) return
      done = true
      off()
      window.clearTimeout(timer)
      resolve(value)
    }
    const off = onHostMessage((message) => {
      if (message.type === 'session:restored') {
        finish((message.payload as SessionSnapshot) ?? null)
      }
    })
    const timer = window.setTimeout(() => finish(null), timeoutMs)

    postToHost('session:restore')
  })
}

/** Version numbers for the Settings diagnostics card. */
export function requestAppInfo(timeoutMs = 2500): Promise<AppInfo | null> {
  if (!isHost) return Promise.resolve(null)

  return new Promise((resolve) => {
    let done = false
    const finish = (value: AppInfo | null) => {
      if (done) return
      done = true
      off()
      window.clearTimeout(timer)
      resolve(value)
    }
    const off = onHostMessage((message) => {
      if (message.type === 'app:info') finish((message.payload as AppInfo) ?? null)
    })
    const timer = window.setTimeout(() => finish(null), timeoutMs)

    postToHost('app:info')
  })
}

/** Version, OS, log path and the last error lines, for the diagnostics buttons. */
export function requestDiagnostics(timeoutMs = 2500): Promise<Diagnostics | null> {
  if (!isHost) return Promise.resolve(null)

  return new Promise((resolve) => {
    let done = false
    const finish = (value: Diagnostics | null) => {
      if (done) return
      done = true
      off()
      window.clearTimeout(timer)
      resolve(value)
    }
    const off = onHostMessage((message) => {
      if (message.type === 'logs:diagnostics') {
        finish((message.payload as Diagnostics) ?? null)
      }
    })
    const timer = window.setTimeout(() => finish(null), timeoutMs)

    postToHost('logs:diagnostics')
  })
}

export function openLogFolder(): void {
  postToHost('logs:open')
}

/** A diagnostic line for the host log. Debug entries are not user errors. */
export function logDebug(message: string): void {
  console.debug(`[flux] ${message}`)
  if (isHost) postToHost('log:debug', { message: message.slice(0, 800) })
}

/** Copies text with the native clipboard, which does not need window focus. */
export function copyViaHost(text: string, timeoutMs = 2000): Promise<boolean> {
  if (!isHost) return Promise.resolve(false)

  return new Promise((resolve) => {
    let done = false
    const finish = (value: boolean) => {
      if (done) return
      done = true
      off()
      window.clearTimeout(timer)
      resolve(value)
    }
    const off = onHostMessage((message) => {
      if (message.type !== 'clipboard:written') return
      const payload = message.payload as { ok?: boolean } | undefined
      finish(Boolean(payload?.ok))
    })
    const timer = window.setTimeout(() => finish(false), timeoutMs)

    postToHost('clipboard:write', { text })
  })
}

/** The real window and startup state from the host, not a saved UI copy. */
export function requestWindowSettings(timeoutMs = 2500): Promise<WindowSettings | null> {
  if (!isHost) return Promise.resolve(null)

  return new Promise((resolve) => {
    let done = false
    const finish = (value: WindowSettings | null) => {
      if (done) return
      done = true
      off()
      window.clearTimeout(timer)
      resolve(value)
    }
    const off = onHostMessage((message) => {
      if (message.type === 'window:settings') {
        finish((message.payload as WindowSettings) ?? null)
      }
    })
    const timer = window.setTimeout(() => finish(null), timeoutMs)

    postToHost('window:settings')
  })
}

/** Applies one switch and answers with the real state after the change. */
export function setWindowSetting(
  key: WindowSettingKey,
  enabled: boolean,
  timeoutMs = 3000,
): Promise<WindowSettings | null> {
  if (!isHost) return Promise.resolve(null)

  return new Promise((resolve) => {
    let done = false
    const finish = (value: WindowSettings | null) => {
      if (done) return
      done = true
      off()
      window.clearTimeout(timer)
      resolve(value)
    }
    const off = onHostMessage((message) => {
      if (message.type === 'window:settings') {
        finish((message.payload as WindowSettings) ?? null)
      }
    })
    const timer = window.setTimeout(() => finish(null), timeoutMs)

    postToHost('window:set', { key, enabled })
  })
}

export function dragWindow(): void {
  postToHost('window:drag')
}

export function minimizeWindow(): void {
  postToHost('window:minimize')
}

export function toggleMaximizeWindow(): void {
  postToHost('window:maximize')
}

export function closeWindow(): void {
  postToHost('window:close')
}
