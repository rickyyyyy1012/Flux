/**
 * UI error reporting.
 *
 * Hooks the three places a Vue app can fail: the Vue error handler, window.onerror
 * and unhandled promise rejections. A caught error always goes to the console. In
 * the desktop app it also goes to the host, which writes it to the daily log, and
 * one calm notice appears per app session per error kind. In a browser or the demo
 * nothing is sent and nothing is shown, so those pages cannot break.
 *
 * Reporting can be turned off in Settings › Privacy and diagnostics. Turning it
 * off stops the host report and the notice. The console and the host's own log
 * keep working, so a bug can still be found.
 */

import type { App } from 'vue'
import { ref } from 'vue'

import {
  cachedAppVersion,
  copyViaHost,
  isHost,
  openLogFolder as requestOpenLogFolder,
  postToHost,
  requestDiagnostics,
} from './ipc'

export const errorNotice = ref<{ message: string; kind: string } | null>(null)

const isDemo = Boolean((window as Window & { __fluxDemo?: boolean }).__fluxDemo)
/** Only the real desktop app has a host log and a log folder. */
const talksToHost = isHost && !isDemo

let reportingEnabled = true
let installed = false
let noticeTimer: number | undefined

/** A notice shows once per session for each kind of error, not for every repeat. */
const shownKinds = new Set<string>()

export function setErrorReportingEnabled(enabled: boolean): void {
  reportingEnabled = enabled
  if (!enabled) dismissErrorNotice()
}

export function dismissErrorNotice(): void {
  window.clearTimeout(noticeTimer)
  errorNotice.value = null
}

function describe(error: unknown): { message: string; stack: string } {
  if (error instanceof Error) {
    return { message: error.message || error.name || 'Unknown error', stack: error.stack ?? '' }
  }
  if (typeof error === 'string') return { message: error, stack: '' }
  try {
    const text = JSON.stringify(error)
    return { message: text ? text.slice(0, 400) : String(error), stack: '' }
  } catch {
    return { message: String(error), stack: '' }
  }
}

function currentRoute(): string {
  return window.location.hash.replace(/^#/, '') || window.location.pathname || '/'
}

function showNotice(kind: string, message: string): void {
  const key = `${kind}:${message.slice(0, 120)}`
  if (shownKinds.has(key)) return
  shownKinds.add(key)

  errorNotice.value = { message, kind }
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(dismissErrorNotice, 10_000)
}

/** Formats a short report and hands it to the host. Never throws. */
function report(kind: string, error: unknown, info = ''): void {
  try {
    const { message, stack } = describe(error)
    const text = info ? `${message} (${info})` : message

    console.error(`[flux] ${kind} error: ${text}`, error)

    if (!reportingEnabled) return

    if (talksToHost) {
      postToHost('log:error', {
        kind,
        message: text,
        stack,
        route: currentRoute(),
        version: cachedAppVersion(),
      })
    }

    if (talksToHost) showNotice(kind, text)
  } catch {
    // An error handler must never throw.
  }
}

/** Installs the handlers once. Safe to call from both the app and the demo entry. */
export function installErrorHandling(app: App): void {
  if (installed) return
  installed = true

  app.config.errorHandler = (error, _instance, info) => {
    report('vue', error, info)
  }

  window.addEventListener('error', (event) => {
    report('window', event.error ?? event.message)
  })

  window.addEventListener('unhandledrejection', (event) => {
    report('promise', event.reason)
  })
}

export function openLogFolder(): void {
  if (talksToHost) requestOpenLogFolder()
  else console.info('[flux] The log folder is only available in the desktop app.')
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Older WebView2 builds and plain http pages need the old path.
  }

  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const copied = document.execCommand('copy')
    area.remove()
    return copied
  } catch {
    return false
  }
}

/** Version, OS and the last error lines, on the clipboard. */
export async function copyDiagnostics(): Promise<boolean> {
  try {
    let version = cachedAppVersion()
    let os = navigator.userAgent || 'Unknown OS'
    let logPath = 'Only available in the desktop app'
    let lines: string[] = []

    if (talksToHost) {
      const answer = await requestDiagnostics()
      if (answer) {
        version = answer.version || version
        os = answer.os || os
        logPath = answer.logPath || logPath
        lines = Array.isArray(answer.lines) ? answer.lines : []
      }
    }

    const text = [
      `Flux ${version}`,
      `OS: ${os}`,
      `Log folder: ${logPath}`,
      '',
      'Last errors:',
      ...(lines.length ? lines : ['No errors or warnings in the latest log.']),
    ].join('\n')

    // The host clipboard works without window focus; the browser API is a fallback.
    if (talksToHost && (await copyViaHost(text))) return true

    return await writeClipboard(text)
  } catch {
    return false
  }
}
