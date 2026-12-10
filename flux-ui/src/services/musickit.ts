/**
 * MusicKit JS v3 service.
 *
 * Developer tokens must be minted server-side (Apple Developer private key), so the
 * service takes one from `VITE_MUSICKIT_DEVELOPER_TOKEN` or from a token endpoint
 * (`VITE_MUSICKIT_TOKEN_ENDPOINT`, default `/musickit-token.json`).
 * The music user token is persisted by the native host, never by the browser.
 */

import { cachedDeveloperToken } from './ipc'

const SCRIPT_SRC = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js'
const AUTHORIZE_ORIGIN = 'https://authorize.music.apple.com'
const TOKEN_ENDPOINT =
  (import.meta.env.VITE_MUSICKIT_TOKEN_ENDPOINT as string | undefined) ?? '/musickit-token.json'
const CONFIGURED_TOKEN = (
  import.meta.env.VITE_MUSICKIT_DEVELOPER_TOKEN as string | undefined
)?.trim()

interface MusicKitApiResponse {
  data?: unknown
  storefront?: string
}

interface MusicKitPlayer {
  isPlaying: boolean
  volume: number
  currentPlaybackTime: number
  currentPlaybackDuration: number
  seekToTime: (seconds: number) => void
  play: () => Promise<void> | void
  pause: () => void
  skipToNextItem?: () => Promise<void> | void
  skipToPreviousItem?: () => Promise<void> | void
}

export interface MusicKitInstance {
  musicUserToken?: string
  storefrontId?: string
  isAuthorized: boolean
  /** MusicKit v3 exposes playback both flat and through player, depending on build. */
  playbackState?: number
  isPlaying?: boolean
  currentPlaybackTime?: number
  currentPlaybackDuration?: number
  volume?: number
  player?: MusicKitPlayer
  api: { music: (path: string) => Promise<MusicKitApiResponse> }
  authorize: () => Promise<string>
  unauthorize: () => Promise<void>
  setQueue: (options: Record<string, unknown>) => Promise<unknown>
  play: () => Promise<void> | void
  pause: () => void
  stop?: () => Promise<void> | void
  nowPlayingItem?: { id?: string } | null
  seekToTime?: (seconds: number) => void
  skipToNextItem?: () => Promise<void> | void
  skipToPreviousItem?: () => Promise<void> | void
  addEventListener: (name: string, listener: (event?: unknown) => void) => void
  removeEventListener: (name: string, listener: (event?: unknown) => void) => void
}

interface MusicKitGlobal {
  configure: (config: Record<string, unknown>) => MusicKitInstance
  getInstance: () => MusicKitInstance
}

declare global {
  interface Window {
    MusicKit?: MusicKitGlobal
  }
}

export class MusicKitError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MusicKitError'
  }
}

export interface AuthorizeResult {
  musicUserToken: string
  storefront: string | null
}

export interface StorefrontInfo {
  /** Lower-case Apple storefront code: in, gb, us, jp, de, ... */
  id: string
  /** Localised region name, when Apple includes it. */
  name: string | null
}

export interface SessionProbe {
  /** ok = token accepted, rejected = Apple answered 401/403, unreachable = offline. */
  state: 'ok' | 'rejected' | 'unreachable'
  info: StorefrontInfo | null
}

/** Reads data[0].id and data[0].attributes.name from /v1/me/storefront. */
function parseStorefront(payload: unknown): StorefrontInfo | null {
  const body = payload as {
    data?: Array<{ id?: string; attributes?: { name?: string } }>
  }
  const first = Array.isArray(body?.data) ? body.data[0] : undefined
  const id = typeof first?.id === 'string' ? first.id.trim().toLowerCase() : ''
  if (!/^[a-z]{2}$/.test(id)) return null
  return { id, name: first?.attributes?.name ?? null }
}

type TimeListener = (positionMs: number, durationMs: number) => void
type StateListener = (isPlaying: boolean) => void
type ItemListener = (songId: string | null) => void

class MusicKitService {
  private instance: MusicKitInstance | null = null
  private scriptPromise: Promise<void> | null = null
  private developerToken: string | null = null
  private timeListeners = new Set<TimeListener>()
  private stateListeners = new Set<StateListener>()
  private itemListeners = new Set<ItemListener>()
  private wired = false
  private polling = false
  /** Serialises queue changes so two clicks cannot fight over the player. */
  private queueChain: Promise<unknown> = Promise.resolve()
  /** Newest queue request wins; older ones exit before touching MusicKit. */
  private playToken = 0
  private lastItemId: string | null = null
  /** Storefront resolved from the signed-in account, never hardcoded. */
  private detectedStorefront: string | null = null

  /**
   * Volume has one owner: the slider value (master) times a fade factor.
   * Nothing else writes instance.volume, so a fade, mute and the slider cannot
   * fight each other. A new player starts at the same level as the slider.
   */
  private masterVolume = 0.72
  private fadeFactor = 1
  private fadeTimer: number | undefined
  private fadeFrom = 1
  private fadeTo = 1
  private fadeStartedAt = 0
  private fadeEndsAt = 0

  get isConfigured(): boolean {
    // getInstance() can still be null for a moment after configure(), so trust
    // the instance this service already holds as well.
    return this.instance !== null || MusicKitService.readGlobal() !== null
  }

  get isAuthorized(): boolean {
    const instance = this.current()
    return Boolean(instance?.isAuthorized && instance?.musicUserToken)
  }

  get userToken(): string | null {
    return this.current()?.musicUserToken ?? null
  }

  /** Detected account storefront first, then whatever MusicKit reports. */
  get storefrontId(): string | null {
    const live = this.current()?.storefrontId
    const code = this.detectedStorefront ?? (typeof live === 'string' ? live : null)
    return code ? code.trim().toLowerCase() : null
  }

  get isPlaying(): boolean {
    const instance = this.current()
    if (!instance) return false
    return instance.isPlaying ?? instance.player?.isPlaying ?? instance.playbackState === 2
  }

  get positionMs(): number {
    const instance = this.current()
    return Math.round((instance?.currentPlaybackTime ?? instance?.player?.currentPlaybackTime ?? 0) * 1000)
  }

  /** The item MusicKit reports as active, which drives the Now Playing UI. */
  get nowPlayingId(): string | null {
    const item = this.current()?.nowPlayingItem
    const id = item && typeof item === 'object' ? (item as { id?: unknown }).id : null
    return typeof id === 'string' ? id : null
  }

  get durationMs(): number {
    const instance = this.current()
    return Math.round(
      (instance?.currentPlaybackDuration ?? instance?.player?.currentPlaybackDuration ?? 0) * 1000,
    )
  }

  /** The global singleton. Bundle copies of this module must share one instance. */
  private static readGlobal(): MusicKitInstance | null {
    try {
      return window.MusicKit?.getInstance?.() ?? null
    } catch {
      return null
    }
  }

  /**
   * MusicKit returns a snapshot object from getInstance(); the stored one keeps the
   * token it had at configure time. Always read the current singleton instead.
   */
  private current(): MusicKitInstance | null {
    return MusicKitService.readGlobal() ?? this.instance
  }

  private async loadScript(): Promise<void> {
    if (window.MusicKit) return
    if (!this.scriptPromise) {
      this.scriptPromise = new Promise<void>((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`)
        const script = existing ?? document.createElement('script')

        const onLoad = () => {
          script.dataset.state = 'ready'
          window.MusicKit ? resolve() : reject(new MusicKitError('MusicKit loaded without a global.'))
        }
        const onError = () => reject(new MusicKitError('MusicKit JS could not be loaded.'))

        script.addEventListener('load', onLoad, { once: true })
        script.addEventListener('error', onError, { once: true })

        if (!existing) {
          script.src = SCRIPT_SRC
          script.async = true
          document.head.appendChild(script)
        }
      })
    }
    return this.scriptPromise
  }

  private async resolveDeveloperToken(): Promise<string> {
    if (CONFIGURED_TOKEN) {
      this.developerToken = CONFIGURED_TOKEN
      return CONFIGURED_TOKEN
    }
    if (this.developerToken) return this.developerToken

    // The native host extracts the token from the music.apple.com bundle.
    const hostToken = cachedDeveloperToken()
    if (hostToken) {
      this.developerToken = hostToken
      return hostToken
    }

    // Last resort for browser-only development: a local token endpoint.
    const response = await fetch(TOKEN_ENDPOINT, { headers: { accept: 'application/json' } })
    if (!response.ok) {
      throw new MusicKitError(
        `No MusicKit developer token. Add VITE_MUSICKIT_DEVELOPER_TOKEN or serve ${TOKEN_ENDPOINT}.`,
      )
    }
    const body = (await response.json()) as { token?: string } | string
    const token = typeof body === 'string' ? body : (body.token ?? '')
    if (token.split('.').length !== 3) {
      throw new MusicKitError('The MusicKit developer token is not a valid JWT.')
    }
    this.developerToken = token
    return token
  }

  async configure(
    options: { userToken?: string | null; developerToken?: string | null } = {},
  ): Promise<void> {
    if (this.instance) return
    // Another copy of this module may already have configured MusicKit.
    const existing = MusicKitService.readGlobal()
    if (existing) {
      this.instance = existing
      this.wireEvents()
      return
    }
    const supplied = options.developerToken?.trim()
    if (supplied) this.developerToken = supplied

    await this.loadScript()

    const musicKit = window.MusicKit
    if (!musicKit) throw new MusicKitError('MusicKit is not available.')

    const developerToken = await this.resolveDeveloperToken()
    musicKit.configure({
      developerToken,
      app: { name: 'Flux', build: '1.0.0' },
      ...(options.userToken ? { musicUserToken: options.userToken } : {}),
    })

    // configure() returns the namespace, not the callable instance, and the
    // instance can appear a tick later. Wait for it instead of failing.
    this.instance = await this.waitForInstance(musicKit)

    // Keep the first sound at the saved slider level, not at MusicKit's 1.0.
    this.applyVolume()
    this.wireEvents()
  }

  private async waitForInstance(musicKit: MusicKitGlobal): Promise<MusicKitInstance> {
    const read = (): MusicKitInstance | null => {
      try {
        return musicKit.getInstance() ?? null
      } catch {
        return null
      }
    }

    const deadline = Date.now() + 5000
    let instance = read()
    while (!instance && Date.now() < deadline) {
      await new Promise((resolve) => window.setTimeout(resolve, 100))
      instance = read()
    }

    if (!instance) {
      throw new MusicKitError('MusicKit did not start. Check your connection and try again.')
    }
    return instance
  }

  /** True when a stored session is still accepted by Apple. */
  async restore(userToken: string | null | undefined): Promise<boolean> {
    if (!userToken) return false
    await this.configure({ userToken })
    return this.isAuthorized
  }

  /**
   * Opens Apple's consent window and reads the token from its JSON-RPC callback.
   *
   * MusicKit's own authorize() promise can reject even when Apple sends a valid token
   * (its popup window reference is not reliable inside WebView2), so the callback is
   * handled here instead.
   */
  async authorize(): Promise<AuthorizeResult> {
    const instance = this.liveInstance()
    const musicUserToken = await this.authorizeViaPopup(instance)
    return { musicUserToken, storefront: this.storefrontId }
  }

  private authorizeViaPopup(instance: MusicKitInstance): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      let settled = false
      let popup: Window | null = null
      let poll: number | undefined
      const originalOpen = window.open

      const finish = (token: string | null) => {
        if (settled) return
        settled = true
        window.clearInterval(poll)
        window.removeEventListener('message', onMessage)
        window.open = originalOpen
        if (token) resolve(token)
        else reject(new MusicKitError('Sign in was cancelled.'))
      }

      const onMessage = (event: MessageEvent) => {
        if (event.origin !== AUTHORIZE_ORIGIN) return
        const data = event.data as
          | { jsonrpc?: string; method?: string; params?: unknown[] }
          | null
        if (data?.jsonrpc !== '2.0' || data.method !== 'authorize') return
        const value = Array.isArray(data.params) ? data.params[0] : null
        if (typeof value === 'string' && value.length > 0) finish(value)
      }

      // Capture the popup handle so a user-cancelled window is detected.
      window.open = function (url?: string | URL, target?: string, features?: string) {
        const handle = originalOpen.call(window, url as string, target, features)
        popup = handle
        return handle
      } as typeof window.open

      window.addEventListener('message', onMessage)

      // MusicKit's promise is not used; it rejects on WebView2 even after success.
      void instance.authorize().catch(() => undefined)

      poll = window.setInterval(() => {
        if (popup && popup.closed) finish(null)
      }, 600)
    })
  }

  async signOut(): Promise<void> {
    this.clearStorefront()
    const instance = this.current()
    if (!instance) return
    try {
      await instance.unauthorize()
    } catch {
      // Apple rejects unauthorize when the session already expired; nothing to do.
    }
  }

  /** Applies a known code (for example the saved session) without a network call. */
  applyStorefront(code: string | null | undefined): string | null {
    const normalized = typeof code === 'string' ? code.trim().toLowerCase() : ''
    if (!/^[a-z]{2}$/.test(normalized)) return this.detectedStorefront
    this.detectedStorefront = normalized
    try {
      const instance = this.current()
      // Some builds expose storefrontId as read-only; URLs still use the value above.
      if (instance) instance.storefrontId = normalized
    } catch {
      // Ignore: the detected value below is the source of truth for API paths.
    }
    return normalized
  }

  clearStorefront(): void {
    this.detectedStorefront = null
  }

  private async requestStorefront(
    userToken: string,
  ): Promise<{ status: number; info: StorefrontInfo | null }> {
    const developerToken =
      this.developerToken ?? CONFIGURED_TOKEN ?? cachedDeveloperToken() ?? null
    if (!developerToken) return { status: 0, info: null }

    try {
      const response = await fetch('https://api.music.apple.com/v1/me/storefront', {
        headers: {
          Authorization: `Bearer ${developerToken}`,
          'Music-User-Token': userToken,
          Accept: 'application/json',
        },
      })
      if (!response.ok) return { status: response.status, info: null }
      return { status: response.status, info: parseStorefront(await response.json()) }
    } catch {
      return { status: 0, info: null }
    }
  }

  /**
   * Resolves the storefront and tells the caller whether Apple accepted the
   * token. A 401/403 means the saved session is dead and must be replaced.
   */
  async probeSession(userTokenOverride?: string | null): Promise<SessionProbe> {
    const instance = this.current()
    if (!instance) return { state: 'unreachable', info: null }

    const userToken = userTokenOverride?.trim() || instance.musicUserToken || ''
    if (!userToken) return { state: 'rejected', info: null }

    const direct = await this.requestStorefront(userToken)
    if (direct.info) {
      this.applyStorefront(direct.info.id)
      return { state: 'ok', info: direct.info }
    }
    if (direct.status === 401 || direct.status === 403) {
      return { state: 'rejected', info: null }
    }

    // The direct request can be blocked outside the host (CORS); MusicKit sends
    // the same call with its own headers, so try that before giving up.
    try {
      const info = parseStorefront(await instance.api.music('/v1/me/storefront'))
      if (info) {
        this.applyStorefront(info.id)
        return { state: 'ok', info }
      }
    } catch {
      // Offline or Apple refused; the caller keeps the saved session.
    }
    return { state: 'unreachable', info: null }
  }

  /** Storefront for the signed-in account, or null when Apple cannot answer. */
  async detectStorefront(userTokenOverride?: string | null): Promise<StorefrontInfo | null> {
    return (await this.probeSession(userTokenOverride)).info
  }

  /** Authorized GET against the Apple Music REST API (accepts a path or a full next URL). */
  async apiGet<T>(pathOrUrl: string): Promise<T> {
    const instance = this.requireInstance()
    const path = pathOrUrl.startsWith('https://api.music.apple.com')
      ? pathOrUrl.slice('https://api.music.apple.com'.length)
      : pathOrUrl
    // MusicKit wraps the payload as { request, response, data }; the REST body is data.
    const result = (await instance.api.music(path)) as { data?: unknown; response?: unknown }
    if (result && typeof result === 'object' && 'response' in result && 'data' in result) {
      return result.data as T
    }
    return result as T
  }

  async getStorefront(): Promise<string | null> {
    const instance = this.current()
    if (!instance) return null
    try {
      const detected = await this.detectStorefront()
      return detected?.id ?? this.storefrontId
    } catch {
      return this.storefrontId
    }
  }

  /**
   * Queues a whole playlist of song IDs so MusicKit buffers the next track.
   * Operations run one at a time and only the newest request is applied, which
   * stops concurrent setQueue calls from throwing playback errors.
   */
  playSongs(songIds: string[], startIndex = 0): Promise<void> {
    const ids = songIds.filter((id) => typeof id === 'string' && id.length > 0)
    if (!ids.length) return Promise.resolve()

    const token = ++this.playToken

    return this.runExclusive(async () => {
      if (token !== this.playToken) return
      const instance = this.requireInstance()
      const start = Math.max(0, Math.min(startIndex, ids.length - 1))

      try {
        await instance.stop?.()
      } catch {
        // Nothing was playing; MusicKit rejects stop() on an idle player.
      }
      if (token !== this.playToken) return

      await instance.setQueue({ songs: ids, startWith: start })
      if (token !== this.playToken) return

      await instance.play()
    })
  }

  async playTrack(id: string): Promise<void> {
    await this.playSongs([id], 0)
  }

  private runExclusive<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queueChain.then(task, task)
    this.queueChain = run.catch(() => undefined)
    return run
  }

  /** Stops playback without clearing the queue. Used after a blocked song. */
  pause(): void {
    this.current()?.pause()
  }

  async skipToNext(): Promise<void> {
    await this.requireInstance().skipToNextItem?.()
  }

  async skipToPrevious(): Promise<void> {
    await this.requireInstance().skipToPreviousItem?.()
  }

  async togglePlayPause(): Promise<boolean> {
    const instance = this.requireInstance()
    if (this.isPlaying) {
      instance.pause()
      return false
    }
    await instance.play()
    return true
  }

  seekTo(seconds: number): void {
    const instance = this.current()
    if (!instance || !Number.isFinite(seconds)) return
    const target = Math.max(0, seconds)
    if (instance.seekToTime) instance.seekToTime(target)
    else instance.player?.seekToTime(target)
  }

  /** The slider value. A fade scales it without replacing it. */
  setVolume(value: number): void {
    if (!Number.isFinite(value)) return
    this.masterVolume = Math.min(1, Math.max(0, value))
    this.applyVolume()
  }

  /** The slider level, from 0 to 1. */
  get userVolume(): number {
    return this.masterVolume
  }

  /** What the player is actually set to right now: slider level times fade. */
  get outputVolume(): number {
    return Math.min(1, Math.max(0, this.masterVolume * this.fadeFactor))
  }

  get fadeLevel(): number {
    return this.fadeFactor
  }

  /**
   * Ramps the output to `target` (0..1) over `durationMs`. A new ramp replaces
   * the old one, so a skip or a pause can stop it at once with cancelFade().
   */
  startFade(target: number, durationMs: number): void {
    const to = Math.min(1, Math.max(0, target))
    const duration = Math.max(80, durationMs)
    this.stopFadeTimer()

    this.fadeFrom = this.fadeFactor
    this.fadeTo = to
    this.fadeStartedAt = performance.now()
    this.fadeEndsAt = this.fadeStartedAt + duration

    if (Math.abs(to - this.fadeFrom) < 0.001) {
      this.fadeFactor = to
      this.applyVolume()
      return
    }

    this.fadeTimer = window.setInterval(() => this.tickFade(), 40)
    this.tickFade()
  }

  /** Returns the output to the slider level at once. Safe to call any time. */
  cancelFade(): void {
    this.stopFadeTimer()
    this.fadeFactor = 1
    this.applyVolume()
  }

  private tickFade(): void {
    const now = performance.now()
    const span = this.fadeEndsAt - this.fadeStartedAt
    const progress = span <= 0 ? 1 : Math.min(1, Math.max(0, (now - this.fadeStartedAt) / span))
    this.fadeFactor = this.fadeFrom + (this.fadeTo - this.fadeFrom) * progress

    if (progress >= 1) {
      this.fadeFactor = this.fadeTo
      this.stopFadeTimer()
    }

    this.applyVolume()
  }

  private stopFadeTimer(): void {
    if (this.fadeTimer === undefined) return
    window.clearInterval(this.fadeTimer)
    this.fadeTimer = undefined
  }

  /** One write path for the real player; a missing instance is not an error. */
  private applyVolume(): void {
    const instance = this.current()
    if (!instance) return

    const level = this.outputVolume
    try {
      if (typeof instance.volume === 'number') instance.volume = level
      else if (instance.player) instance.player.volume = level
    } catch {
      // A player that is being rebuilt rejects volume writes; the next call retries.
    }
  }

  onTimeChange(listener: TimeListener): () => void {
    this.timeListeners.add(listener)
    this.ensurePoller()
    return () => this.timeListeners.delete(listener)
  }

  onPlaybackState(listener: StateListener): () => void {
    this.stateListeners.add(listener)
    this.ensurePoller()
    return () => this.stateListeners.delete(listener)
  }

  onNowPlayingChange(listener: ItemListener): () => void {
    this.itemListeners.add(listener)
    this.ensurePoller()
    return () => this.itemListeners.delete(listener)
  }

  /** MusicKit's time event is unreliable here; poll the live values instead. */
  private ensurePoller(): void {
    if (this.polling) return
    this.polling = true
    window.setInterval(() => {
      for (const listener of this.timeListeners) listener(this.positionMs, this.durationMs)
      for (const listener of this.stateListeners) listener(this.isPlaying)

      // The active item is the only source of truth for the Now Playing title.
      const id = this.nowPlayingId
      if (id !== this.lastItemId) {
        this.lastItemId = id
        for (const listener of this.itemListeners) listener(id)
      }
    }, 500)
  }

  private requireInstance(): MusicKitInstance {
    return this.liveInstance()
  }

  /** The live singleton, which is the object that carries authorize() and the player. */
  private liveInstance(): MusicKitInstance {
    const live = window.MusicKit?.getInstance?.() ?? this.instance
    if (!live) throw new MusicKitError('MusicKit is not configured.')
    return live
  }

  private wireEvents(): void {
    if (this.wired) return
    const instance = this.current()
    if (!instance) return
    this.wired = true

    const emitTime = () => {
      const position = this.positionMs
      const duration = this.durationMs
      for (const listener of this.timeListeners) listener(position, duration)
    }

    const emitState = () => {
      const playing = this.isPlaying
      for (const listener of this.stateListeners) listener(playing)
    }

    // Item changes must reach the player at once: Apple can skip a blocked song
    // by itself, and the player has to stop before the next item starts.
    const emitItem = () => {
      const id = this.nowPlayingId
      if (id === this.lastItemId) return
      this.lastItemId = id
      for (const listener of this.itemListeners) listener(id)
    }

    instance.addEventListener('playbackTimeDidChange', emitTime)
    instance.addEventListener('playbackStateDidChange', emitState)
    instance.addEventListener('nowPlayingItemDidChange', emitTime)
    instance.addEventListener('nowPlayingItemDidChange', emitItem)
  }
}

export const music = new MusicKitService()
