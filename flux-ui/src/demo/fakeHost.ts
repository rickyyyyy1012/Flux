/**
 * Stands in for the .NET host. It answers the same JSON messages that
 * Flux.Host sends over WebView2, so the real stores and views run unchanged.
 * Only the host parts are faked: the session, the developer token and the
 * window/version replies.
 */

import { DEMO_DEVELOPER_TOKEN, DEMO_SESSION_TOKEN, DEMO_STOREFRONT } from './fixtures'

type HostListener = (event: MessageEvent) => void

interface HostMessage {
  type?: string
  payload?: unknown
}

const DEMO_VERSION = '1.0.0-demo'

export function installFakeHost(): void {
  const listeners = new Set<HostListener>()
  const windowSettings = { closeToTray: true, startMinimized: true, startWithWindows: false }

  function emit(type: string, payload?: unknown): void {
    const event = { data: { type, payload } } as MessageEvent
    for (const listener of listeners) listener(event)
  }

  const webview = {
    postMessage(message: HostMessage): void {
      // A real host answers asynchronously; keep the same ordering here.
      window.setTimeout(() => {
        switch (message.type) {
          case 'session:restore':
            emit('session:restored', {
              musicUserToken: DEMO_SESSION_TOKEN,
              storefront: DEMO_STOREFRONT,
              savedAt: new Date().toISOString(),
            })
            break
          case 'auth:token':
            emit('developerToken', {
              token: DEMO_DEVELOPER_TOKEN,
              expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
            })
            break
          case 'session:save':
            emit('session:saved', { ok: true, savedAt: new Date().toISOString() })
            break
          case 'session:clear':
            emit('session:cleared', { ok: true })
            break
          case 'app:info':
            emit('app:info', {
              mode: 'release',
              version: DEMO_VERSION,
              os: 'Browser demo',
              dotnet: 'demo',
              webview2: 'demo',
            })
            break
          case 'window:settings':
            emit('window:settings', { ...windowSettings })
            break
          case 'window:set': {
            const body = (message.payload ?? {}) as { key?: string; enabled?: boolean }
            const value = Boolean(body.enabled)
            if (body.key === 'closeToTray') windowSettings.closeToTray = value
            else if (body.key === 'startMinimized') windowSettings.startMinimized = value
            else if (body.key === 'startWithWindows') windowSettings.startWithWindows = value
            emit('window:settings', { ...windowSettings })
            break
          }
          case 'logs:diagnostics':
            emit('logs:diagnostics', {
              version: DEMO_VERSION,
              os: 'Browser demo',
              logPath: 'Not available in the demo',
              lines: [],
            })
            break
          default:
            // window:*, discord:* and other host calls have nothing to do here.
            break
        }
      }, 20)
    },
    addEventListener(type: string, listener: HostListener): void {
      if (type === 'message') listeners.add(listener)
    },
    removeEventListener(type: string, listener: HostListener): void {
      if (type === 'message') listeners.delete(listener)
    },
  }

  const target = window as Window & { chrome?: Record<string, unknown> }
  target.chrome = { ...(target.chrome ?? {}), webview }

  window.setTimeout(() => emit('host:ready', { mode: 'release', version: DEMO_VERSION }), 30)
}
