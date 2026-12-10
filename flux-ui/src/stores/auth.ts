import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { t } from '@/i18n'
import {
  clearSession,
  isHost,
  onHostMessage,
  postToHost,
  requestDeveloperToken,
  requestSession,
  saveSessionAndWait,
} from '@/services/ipc'
import { music } from '@/services/musickit'
import { useLibraryStore } from '@/stores/library'

export type AuthStatus = 'booting' | 'signed-in' | 'signed-out' | 'unavailable'

/** MusicKit applies a stored user token asynchronously after configure. */
async function waitForAuthorized(timeoutMs = 5000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline && !music.isAuthorized) {
    await new Promise((resolve) => window.setTimeout(resolve, 120))
  }
  return music.isAuthorized
}

export const useAuthStore = defineStore('auth', () => {
  const status = ref<AuthStatus>('booting')
  const storefront = ref<string | null>(null)
  const storefrontName = ref<string | null>(null)
  // MusicKit does not expose the account name, so the app shows no name at all
  // instead of a hardcoded one. The label below keeps the sidebar readable.
  const displayName = ref('')
  const error = ref<string | null>(null)
  const signingIn = ref(false)

  const library = useLibraryStore()

  const isSignedIn = computed(() => status.value === 'signed-in')
  const isBusy = computed(() => status.value === 'booting')

  const displayLabel = computed(() => displayName.value.trim() || t('Account'))

  const initials = computed(() =>
    displayLabel.value
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join(''),
  )

  async function bootstrap(): Promise<void> {
    status.value = 'booting'
    error.value = null

    try {
      // The host restores the DPAPI session and supplies the developer token it
      // extracted from music.apple.com, so no .env value is needed.
      const [session, token] = await Promise.all([requestSession(), requestDeveloperToken()])
      await music.configure({
        userToken: session?.musicUserToken,
        developerToken: token?.token,
      })

      if (session?.musicUserToken) {
        // MusicKit validates the restored token in the background, so isAuthorized
        // can still be false here. Trust the saved session and let the library load
        // confirm it.
        storefront.value = session.storefront?.toLowerCase() ?? null
        // Apply the saved region before any catalog call, so the first request is
        // already in the right storefront and never flashes "us".
        music.applyStorefront(storefront.value)
        status.value = 'signed-in'

        await waitForAuthorized()

        const probe = await music.probeSession()

        // Apple rejected the saved token (for example after a region change or
        // an expired session). Drop it now instead of showing 403 errors.
        if (probe.state === 'rejected') {
          // Also clears the copy MusicKit keeps in its own storage, so the next
          // sign-in opens Apple's window instead of replaying the dead token.
          await music.signOut()
          clearSession()
          music.clearStorefront()
          storefront.value = null
          storefrontName.value = null
          status.value = 'signed-out'
          error.value = t('Your Apple Music session expired. Sign in again.')
          return
        }

        if (probe.info) {
          storefront.value = probe.info.id
          storefrontName.value = probe.info.name
        } else if (storefront.value) {
          // Offline: keep the saved region so catalog calls stay correct.
          music.applyStorefront(storefront.value)
        }

        await library.refresh(true)
        return
      }

      status.value = 'signed-out'
      // Only a real configure failure sets an error (it lands in the catch below).
      // The token push can be silent when a cached token already exists.
      if (!music.isConfigured && token?.error) error.value = token.error
    } catch (cause) {
      status.value = music.isConfigured ? 'signed-out' : 'unavailable'
      error.value = cause instanceof Error ? cause.message : t('MusicKit is unavailable.')
    }
  }

  async function signIn(): Promise<void> {
    if (signingIn.value) return
    signingIn.value = true
    error.value = null

    try {
      if (!music.isConfigured) {
        const token = await requestDeveloperToken()
        await music.configure({ developerToken: token?.token })
      }

      // MusicKit can hold a stale user token in its own storage. Clear it so
      // Apple shows the sign-in window instead of returning the dead token.
      if (music.isAuthorized) await music.signOut()

      // MusicKit opens Apple's sign-in inside the native WebView2 window.
      const result = await music.authorize()

      // Read the account's real region before saving, so the session and the
      // catalog calls use the same storefront.
      const probe = await music.probeSession(result.musicUserToken)
      if (probe.state === 'rejected') {
        throw new Error(t('Apple rejected this sign-in. Please try again.'))
      }
      const code = probe.info?.id ?? result.storefront?.toLowerCase() ?? null
      storefront.value = music.applyStorefront(code)
      storefrontName.value = probe.info?.name ?? null

      if (isHost) {
        const saved = await saveSessionAndWait({
          musicUserToken: result.musicUserToken,
          storefront: storefront.value,
        })
        if (!saved) throw new Error(t('Flux could not save the Apple Music session.'))

        // Reload so MusicKit starts with the restored user token.
        window.location.reload()
        return
      }

      status.value = 'signed-in'
      await library.refresh(true)
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : t('Sign in was cancelled.')
      status.value = music.isConfigured ? 'signed-out' : 'unavailable'
      // The reason is a short app message, never a token or an account detail.
      if (isHost) postToHost('auth:signInFailed', { reason: error.value })
    } finally {
      signingIn.value = false
    }
  }

  async function signOut(): Promise<void> {
    await music.signOut()
    // Wipe the token and the region, so another account from any country can
    // sign in on this machine without inheriting the old storefront.
    clearSession()
    library.clearTrackCache()
    library.clear()
    storefront.value = null
    storefrontName.value = null
    status.value = 'signed-out'
  }

  /** Re-detects the region, for example after a network change. */
  async function refreshStorefront(): Promise<void> {
    const detected = await music.detectStorefront()
    if (!detected) return
    storefront.value = detected.id
    storefrontName.value = detected.name
    if (isHost) {
      const saved = music.userToken
      if (saved) postToHost('session:save', { musicUserToken: saved, storefront: detected.id })
    }
  }

  onHostMessage((message) => {
    if (message.type === 'developerToken') {
      // The host may push a fresh token after launch; configure on demand later.
      const payload = message.payload as { token?: string | null; error?: string | null } | undefined
      if (!music.isConfigured && payload?.error) error.value = payload.error
    }
  })

  return {
    status,
    storefront,
    storefrontName,
    displayName,
    displayLabel,
    error,
    signingIn,
    isSignedIn,
    isBusy,
    initials,
    bootstrap,
    signIn,
    signOut,
    refreshStorefront,
  }
})
