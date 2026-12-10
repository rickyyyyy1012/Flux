<script setup lang="ts">
import {
  Check,
  ClipboardCopy,
  FolderOpen,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  LogOut,
  Trash2,
} from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import AccentPicker from '@/components/AccentPicker.vue'
import FluxMark from '@/components/FluxMark.vue'
import SpringToggle from '@/components/SpringToggle.vue'
import { LOCALES, t } from '@/i18n'
import { copyDiagnostics, openLogFolder } from '@/services/errors'
import {
  requestAppInfo,
  requestDiagnostics,
  requestWindowSettings,
  setWindowSetting,
  type AppInfo,
  type Diagnostics,
  type WindowSettingKey,
  type WindowSettings,
} from '@/services/ipc'
import { scrobbler, testConnection } from '@/services/listenbrainz'
import { music } from '@/services/musickit'
import { SHORTCUTS } from '@/services/shortcuts'
import { checkForUpdates, updater } from '@/services/updater'
import pkg from '../../package.json'
import { useAuthStore } from '@/stores/auth'
import { useLibraryStore } from '@/stores/library'
import { useListeningStore } from '@/stores/listening'
import { useUiStore } from '@/stores/ui'
import {
  CROSSFADE_OPTIONS,
  LISTENBRAINZ_DEFAULT_SERVER,
  THEMES,
  useSettingsStore,
  type CoverSize,
} from '@/stores/settings'

const settings = useSettingsStore()
const auth = useAuthStore()
const library = useLibraryStore()
const listening = useListeningStore()
const ui = useUiStore()

const refreshing = ref(false)
const confirmingClear = ref(false)
const listenFeedback = ref<string | null>(null)
const feedback = ref<string | null>(null)
const appInfo = ref<AppInfo | null>(null)
const diagnostics = ref<Diagnostics | null>(null)
const diagnosticsFeedback = ref<string | null>(null)
const windowSettings = ref<WindowSettings | null>(null)
let feedbackTimer: number | undefined
let diagnosticsTimer: number | undefined

onMounted(async () => {
  appInfo.value = await requestAppInfo()
  diagnostics.value = await requestDiagnostics()
  // Read the real Windows state, so a manual change is never hidden.
  windowSettings.value = await requestWindowSettings()
})

onBeforeUnmount(() => {
  window.clearTimeout(feedbackTimer)
  window.clearTimeout(diagnosticsTimer)
})

async function updateWindowSetting(key: WindowSettingKey, value: boolean): Promise<void> {
  const next = await setWindowSetting(key, value)
  if (next) windowSettings.value = next
}

function openLogs(): void {
  openLogFolder()
}

async function copyLogs(): Promise<void> {
  const copied = await copyDiagnostics()
  diagnosticsFeedback.value = t(
    copied ? 'Diagnostics copied.' : 'Could not copy the diagnostics.',
  )
  window.clearTimeout(diagnosticsTimer)
  diagnosticsTimer = window.setTimeout(() => (diagnosticsFeedback.value = null), 3200)
}

function dependency(name: string): string {
  const version = (pkg.dependencies as Record<string, string>)[name] ?? ''
  return version.replace(/^[\^~]/, '') || '—'
}

function devDependency(name: string): string {
  const version = (pkg.devDependencies as Record<string, string>)[name] ?? ''
  return version.replace(/^[\^~]/, '') || '—'
}

/** Runtime numbers come from the C# host; libraries come from package.json. */
const stack = computed(() => [
  { name: '.NET Runtime', version: appInfo.value?.dotnet ?? '—' },
  { name: 'WebView2 Runtime', version: appInfo.value?.webview2 ?? '—' },
  { name: 'Vue', version: dependency('vue') },
  { name: 'Quasar', version: dependency('quasar') },
  { name: 'Vite', version: devDependency('vite') },
  { name: 'TypeScript', version: devDependency('typescript') },
  { name: 'Pinia', version: dependency('pinia') },
  { name: 'Lucide Icons', version: dependency('lucide-vue-next') },
  { name: 'Apple MusicKit JS', version: 'v3' },
])

const storefrontLabel = computed(() => {
  if (!auth.storefront) return '—'
  const code = auth.storefront.toUpperCase()
  return auth.storefrontName ? `${code} · ${auth.storefrontName}` : code
})
const tokenStatus = computed(() => {
  if (!auth.isSignedIn) return t('Signed out')
  return music.userToken ? t('Session active') : t('Session pending')
})

const updateFeedback = computed(() => {
  if (updater.error) return updater.error
  if (!updater.feedback) return null
  return t(updater.feedback.key, updater.feedback.params)
})

const tokenEditing = ref(false)
const tokenDraft = ref('')

const maskedToken = computed(() => {
  const token = settings.listenbrainzToken
  return token ? `••••••••••••${token.slice(-4)}` : ''
})

const listenbrainzHint = computed(() => {
  if (!settings.listenbrainzToken) return t('No token yet.')
  if (scrobbler.phase === 'checking') return t('Checking the token…')
  if (scrobbler.phase === 'error' && scrobbler.message) return scrobbler.message
  if (settings.listenbrainzUsername) {
    return t('Connected as {name}', { name: settings.listenbrainzUsername })
  }
  return t('Token saved. Test the connection.')
})

function editToken(): void {
  tokenDraft.value = settings.listenbrainzToken ?? ''
  tokenEditing.value = true
}

function cancelToken(): void {
  tokenEditing.value = false
  tokenDraft.value = ''
}

function saveToken(): void {
  const token = tokenDraft.value.trim()
  if (!token) return
  settings.listenbrainzToken = token
  settings.listenbrainzUsername = null
  scrobbler.username = null
  scrobbler.message = null
  tokenEditing.value = false
  tokenDraft.value = ''
  void testConnection()
}

function normalizeServerField(): void {
  const text = settings.listenbrainzServer.trim().replace(/\/+$/, '')
  settings.listenbrainzServer = /^https?:\/\//i.test(text)
    ? text
    : LISTENBRAINZ_DEFAULT_SERVER
}

const crossfadeIndex = computed(() => {
  const at = CROSSFADE_OPTIONS.indexOf(settings.crossfadeSeconds)
  return at < 0 ? 0 : at
})
const crossfadeLabel = computed(() =>
  settings.crossfadeSeconds === 0 ? t('Off') : `${settings.crossfadeSeconds} s`,
)

function onCrossfadeInput(event: Event): void {
  const input = event.target as HTMLInputElement
  const seconds = CROSSFADE_OPTIONS[Number(input.value)]
  if (typeof seconds === 'number') settings.crossfadeSeconds = seconds
}

const resolutionOptions: { value: CoverSize; label: string; hint: string }[] = [
  { value: 200, label: 'Standard', hint: '200 px' },
  { value: 500, label: 'High-Res', hint: '500 px' },
]

function flash(message: string): void {
  feedback.value = message
  window.clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => (feedback.value = null), 3200)
}

/** Settings › Your listening: the confirm step guards the delete. */
function clearListening(): void {
  listening.clear()
  confirmingClear.value = false
  listenFeedback.value = t('Listening history cleared.')
  window.setTimeout(() => (listenFeedback.value = null), 3200)
}

async function refreshLibrary(): Promise<void> {
  if (refreshing.value) return
  refreshing.value = true
  try {
    await library.refreshAll()
    flash(t('Library refreshed. {count} playlists loaded.', { count: library.playlists.length }))
  } catch {
    flash(t('Could not refresh the library. Try again.'))
  } finally {
    refreshing.value = false
  }
}
</script>

<template>
  <section class="settings view">
    <header class="settings__head">
      <p class="eyebrow">{{ t('Preferences') }}</p>
      <h1 class="settings__title">{{ t('Settings') }}</h1>
      <p class="settings__sub">{{ t('Themes, playback behaviour and your Apple Music session.') }}</p>
    </header>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Appearance & Themes') }}</h2>
        <p>{{ t('Pick a palette. The window repaints as soon as you choose.') }}</p>
      </div>

      <div class="themes">
        <button
          v-for="(item, position) in THEMES"
          :key="item.id"
          class="theme"
          :class="{ 'theme--active': settings.theme === item.id }"
          type="button"
          :style="{ '--swatch-base': item.base, '--swatch-accent': item.accent, '--i': position }"
          :aria-pressed="settings.theme === item.id"
          @click="settings.setTheme(item.id)"
        >
          <span class="theme__preview">
            <span class="theme__rail" />
            <span class="theme__card theme__card--one" />
            <span class="theme__card theme__card--two" />
            <span class="theme__accent" />
          </span>
          <span class="theme__meta">
            <span class="theme__name">{{ item.name }}</span>
            <span class="theme__tagline">{{ item.tagline }}</span>
          </span>
          <span v-if="settings.theme === item.id" class="theme__check">
            <Check :size="11" :stroke-width="3" />
          </span>
        </button>
      </div>

      <div class="accent-block">
        <div class="accent-block__head">
          <p class="accent-block__title">{{ t('Accent colour') }}</p>
          <p class="accent-block__hint">
            {{ t('Buttons, the playing row, the progress bar and focus rings use this colour.') }}
          </p>
        </div>
        <AccentPicker />
      </div>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Playback & Audio') }}</h2>
        <p>{{ t('Small changes that alter how playback behaves.') }}</p>
      </div>

      <div class="rows">
        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Dynamic Hero Glow') }}</p>
            <p class="row__hint">{{ t('Sample the real cover art and tint the playlist header with it.') }}</p>
          </div>
          <SpringToggle v-model="settings.dynamicGlow" :label="t('Dynamic Hero Glow')" />
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Reduced Motion') }}</p>
            <p class="row__hint">{{ t('Calm the page, card and list animations.') }}</p>
          </div>
          <SpringToggle v-model="settings.reducedMotion" :label="t('Reduced Motion')" />
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Autoplay Similar Tracks') }}</p>
            <p class="row__hint">{{ t('When a queue ends, keep playing from the same album.') }}</p>
          </div>
          <SpringToggle v-model="settings.autoplaySimilar" :label="t('Autoplay Similar Tracks')" />
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Gapless playback') }}</p>
            <p class="row__hint">
              {{ t('The next song starts straight from the music queue, with no reload.') }}
            </p>
          </div>
          <SpringToggle v-model="settings.gaplessPlayback" :label="t('Gapless playback')" />
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Crossfade') }}</p>
            <p class="row__hint">
              {{
                t(
                  'Fades the current song out and the next one in. One player cannot play two songs at once.',
                )
              }}
            </p>
          </div>
          <div class="crossfade">
            <input
              class="crossfade__range"
              type="range"
              min="0"
              max="5"
              step="1"
              :value="crossfadeIndex"
              :aria-label="t('Crossfade')"
              :aria-valuetext="crossfadeLabel"
              @input="onCrossfadeInput"
            />
            <span class="crossfade__value">{{ crossfadeLabel }}</span>
          </div>
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Discord Rich Presence') }}</p>
            <p class="row__hint">
              {{ t('Show the current track on your Discord profile. It uses the Discord app on this PC.') }}
            </p>
          </div>
          <SpringToggle v-model="settings.discordPresence" :label="t('Discord Rich Presence')" />
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Cover Art Resolution') }}</p>
            <p class="row__hint">{{ t('Higher resolution costs a little more bandwidth.') }}</p>
          </div>
          <div class="segmented" role="group" :aria-label="t('Cover Art Resolution')">
            <button
              v-for="option in resolutionOptions"
              :key="option.value"
              class="segmented__item"
              :class="{ 'segmented__item--active': settings.coverSize === option.value }"
              type="button"
              :aria-pressed="settings.coverSize === option.value"
              @click="settings.coverSize = option.value"
            >
              <span>{{ t(option.label) }}</span>
              <span class="segmented__hint">{{ t(option.hint) }}</span>
            </button>
          </div>
        </div>
      </div>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Scrobbling') }}</h2>
        <p>{{ t('Send the tracks you play to ListenBrainz.') }}</p>
      </div>

      <p class="lb__title">{{ t('ListenBrainz') }}</p>

      <div class="rows">
        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('User token') }}</p>
            <p class="row__hint">
              {{ t('Copy it from your ListenBrainz profile settings. It stays on this device.') }}
            </p>
          </div>
          <div class="lb__secret">
            <template v-if="settings.listenbrainzToken && !tokenEditing">
              <code class="lb__masked">{{ maskedToken }}</code>
              <button class="lb__button" type="button" @click="editToken">
                {{ t('Replace') }}
              </button>
            </template>
            <template v-else>
              <input
                v-model="tokenDraft"
                class="lb__input"
                type="password"
                autocomplete="off"
                spellcheck="false"
                :placeholder="t('Paste your token')"
                :aria-label="t('User token')"
                @keydown.enter="saveToken"
              />
              <button
                class="lb__button lb__button--accent"
                type="button"
                :disabled="!tokenDraft.trim()"
                @click="saveToken"
              >
                {{ t('Save') }}
              </button>
              <button
                v-if="settings.listenbrainzToken"
                class="lb__button"
                type="button"
                @click="cancelToken"
              >
                {{ t('Cancel') }}
              </button>
            </template>
          </div>
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Server') }}</p>
            <p class="row__hint">
              {{ t('The public ListenBrainz API. Change it only for your own server.') }}
            </p>
          </div>
          <input
            v-model="settings.listenbrainzServer"
            class="lb__input lb__input--server"
            type="url"
            spellcheck="false"
            :aria-label="t('Server')"
            @blur="normalizeServerField"
          />
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Connection') }}</p>
            <p class="row__hint">{{ listenbrainzHint }}</p>
          </div>
          <button
            class="lb__button"
            type="button"
            :disabled="!settings.listenbrainzToken || scrobbler.phase === 'checking'"
            @click="testConnection"
          >
            {{ scrobbler.phase === 'checking' ? t('Checking…') : t('Test connection') }}
          </button>
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Scrobble to ListenBrainz') }}</p>
            <p class="row__hint">
              {{ t('Send a now playing event and one listen for each track you play.') }}
            </p>
          </div>
          <SpringToggle
            v-model="settings.listenbrainzScrobbling"
            :disabled="!settings.listenbrainzToken"
            :label="t('Scrobble to ListenBrainz')"
          />
        </div>
      </div>

      <p v-if="settings.listenbrainzQueue.length" class="lb__queue">
        {{
          t('{count} listens are waiting to be sent.', {
            count: settings.listenbrainzQueue.length,
          })
        }}
      </p>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Keyboard shortcuts') }}</h2>
        <p>{{ t('They work on any page. On a Mac, use Cmd in place of Ctrl.') }}</p>
      </div>

      <ul class="keys">
        <li v-for="shortcut in SHORTCUTS" :key="shortcut.action" class="keys__row">
          <span class="keys__combo">
            <kbd v-for="key in shortcut.keys" :key="key">{{ key }}</kbd>
          </span>
          <span class="keys__action">{{ t(shortcut.action) }}</span>
        </li>
      </ul>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Getting started') }}</h2>
        <p>{{ t('The welcome guide opens once on a new install. Watch it again here.') }}</p>
      </div>

      <div class="action">
        <button class="action__button" type="button" @click="ui.openGuide()">
          <Sparkles :size="14" :stroke-width="2" />
          <span>{{ t('Show the welcome guide again') }}</span>
        </button>
      </div>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Language') }}</h2>
        <p>{{ t('Pick the language of the app. The change applies at once.') }}</p>
      </div>

      <div class="segmented" role="group" :aria-label="t('Language')">
        <button
          v-for="item in LOCALES"
          :key="item.id"
          class="segmented__item"
          :class="{ 'segmented__item--active': settings.locale === item.id }"
          type="button"
          :aria-pressed="settings.locale === item.id"
          @click="settings.setLanguage(item.id)"
        >
          <span>{{ item.name }}</span>
        </button>
      </div>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Window and startup') }}</h2>
        <p>{{ t('How Flux closes and how it opens with Windows.') }}</p>
      </div>

      <div class="rows">
        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Close to tray') }}</p>
            <p class="row__hint">
              {{ t('The X button hides Flux in the tray instead of quitting.') }}
            </p>
          </div>
          <SpringToggle
            :model-value="windowSettings?.closeToTray ?? false"
            :label="t('Close to tray')"
            :disabled="!windowSettings"
            @update:model-value="updateWindowSetting('closeToTray', $event)"
          />
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Start Flux when Windows starts') }}</p>
            <p class="row__hint">
              {{ t('Flux opens after you sign in to Windows. No admin rights are needed.') }}
            </p>
          </div>
          <SpringToggle
            :model-value="windowSettings?.startWithWindows ?? false"
            :label="t('Start Flux when Windows starts')"
            :disabled="!windowSettings"
            @update:model-value="updateWindowSetting('startWithWindows', $event)"
          />
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Start minimised') }}</p>
            <p class="row__hint">{{ t('Only used when Flux starts with Windows.') }}</p>
          </div>
          <SpringToggle
            :model-value="windowSettings?.startMinimized ?? false"
            :label="t('Start minimised')"
            :disabled="!windowSettings || !windowSettings.startWithWindows"
            @update:model-value="updateWindowSetting('startMinimized', $event)"
          />
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Show in Windows media controls') }}</p>
            <p class="row__hint">
              {{ t('Off stops volume keys and the lock screen from controlling Flux.') }}
            </p>
          </div>
          <SpringToggle
            v-model="settings.showMediaControls"
            :label="t('Show in Windows media controls')"
          />
        </div>

        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Mini player') }}</p>
            <p class="row__hint">
              {{
                t(
                  'A small player that stays on top of other windows. Press Ctrl+Shift+M to show or hide it.',
                )
              }}
            </p>
          </div>
          <SpringToggle
            v-model="settings.miniAlwaysOnTop"
            :label="t('Mini player stays on top')"
          />
        </div>
      </div>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Library & Cache') }}</h2>
        <p>{{ t('Cached tracks make replays instant. Clear them when your library changes.') }}</p>
      </div>

      <div class="action">
        <button
          class="action__button"
          type="button"
          :disabled="refreshing || !auth.isSignedIn"
          @click="refreshLibrary"
        >
          <RefreshCw :size="14" :stroke-width="2" :class="{ 'action__spin': refreshing }" />
          <span>{{ refreshing ? t('Refreshing…') : t('Refresh Library & Clear Playlist Cache') }}</span>
        </button>
        <Transition name="fade">
          <p v-if="feedback" class="action__feedback">{{ feedback }}</p>
        </Transition>
      </div>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Your listening') }}</h2>
        <p>{{ t('Play counts and times stay on this computer. They are never sent anywhere.') }}</p>
      </div>

      <div class="action">
        <template v-if="confirmingClear">
          <p class="action__confirm">{{ t('Clear all listening history? This cannot be undone.') }}</p>
          <button class="action__button action__button--danger" type="button" @click="clearListening">
            <Trash2 :size="14" :stroke-width="2" />
            <span>{{ t('Yes, clear history') }}</span>
          </button>
          <button class="action__button" type="button" @click="confirmingClear = false">
            <span>{{ t('Cancel') }}</span>
          </button>
        </template>
        <button v-else class="action__button" type="button" @click="confirmingClear = true">
          <Trash2 :size="14" :stroke-width="2" />
          <span>{{ t('Clear my listening history') }}</span>
        </button>
        <Transition name="fade">
          <p v-if="listenFeedback" class="action__feedback">{{ listenFeedback }}</p>
        </Transition>
      </div>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Privacy and diagnostics') }}</h2>
        <p>{{ t('Find and report problems. Logs stay on this computer.') }}</p>
      </div>

      <div class="rows">
        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Send anonymous error reports') }}</p>
            <p class="row__hint">
              {{ t('When off, no error report is sent to the host and no error notice appears. The local log still works.') }}
            </p>
          </div>
          <SpringToggle
            v-model="settings.errorReports"
            :label="t('Send anonymous error reports')"
          />
        </div>
      </div>

      <div class="diagnostics">
        <div class="diagnostics__copy">
          <p class="row__title">{{ t('Log folder') }}</p>
          <p class="diagnostics__path" :title="diagnostics?.logPath">
            {{ diagnostics?.logPath ?? t('Loading…') }}
          </p>
        </div>
        <div class="diagnostics__actions">
          <button class="action__button" type="button" @click="openLogs">
            <FolderOpen :size="14" :stroke-width="2" />
            <span>{{ t('Open log folder') }}</span>
          </button>
          <button class="action__button" type="button" @click="copyLogs">
            <ClipboardCopy :size="14" :stroke-width="2" />
            <span>{{ t('Copy diagnostics') }}</span>
          </button>
        </div>
        <Transition name="fade">
          <p v-if="diagnosticsFeedback" class="action__feedback">{{ diagnosticsFeedback }}</p>
        </Transition>
      </div>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('Account & Session') }}</h2>
        <p>{{ t('The user token is stored encrypted on this computer.') }}</p>
      </div>

      <div class="account">
        <div class="account__item">
          <span class="account__label">{{ t('Storefront') }}</span>
          <span class="account__value">{{ storefrontLabel }}</span>
        </div>
        <div class="account__item">
          <span class="account__label">{{ t('Token status') }}</span>
          <span class="account__value account__value--status">
            <ShieldCheck :size="13" :stroke-width="2" />
            {{ tokenStatus }}
          </span>
        </div>
        <div class="account__item">
          <span class="account__label">{{ t('Signed in as') }}</span>
          <span class="account__value">{{ auth.displayLabel }}</span>
        </div>
      </div>

      <div class="account__actions">
        <button
          v-if="auth.isSignedIn"
          class="signout"
          type="button"
          :disabled="auth.signingIn"
          @click="auth.signOut()"
        >
          <LogOut :size="14" :stroke-width="2" />
          <span>{{ t('Sign Out') }}</span>
        </button>
        <button
          v-else
          class="signin"
          type="button"
          :disabled="auth.signingIn"
          @click="auth.signIn()"
        >
          <Sparkles :size="14" :stroke-width="2" />
          <span>{{ auth.signingIn ? t('Opening Apple Music…') : t('Sign in to Apple Music') }}</span>
        </button>
        <p class="account__note">
          {{ t('{name} theme · saved on this device', { name: settings.activeTheme.name }) }}
        </p>
      </div>
    </section>

    <section class="panel">
      <div class="panel__head">
        <h2>{{ t('About & System Versions') }}</h2>
        <p>{{ t('What this build runs on.') }}</p>
      </div>

      <div class="about__brand">
        <span class="about__mark">
          <FluxMark :size="20" />
        </span>
        <div class="about__brand-copy">
          <p class="about__name">
            Flux v{{ appInfo?.version ?? '—' }}
          </p>
          <p class="about__sub">{{ t('Apple Music desktop client') }}</p>
        </div>
      </div>

      <div class="about__grid">
        <div v-for="component in stack" :key="component.name" class="about__item">
          <span class="about__label">{{ component.name }}</span>
          <span class="about__value">{{ component.version }}</span>
        </div>
      </div>

      <div class="about__update">
        <div class="row">
          <div class="row__copy">
            <p class="row__title">{{ t('Check for updates automatically') }}</p>
            <p class="row__hint">
              {{ t('Looks for a new version at startup and every six hours.') }}
            </p>
          </div>
          <SpringToggle
            v-model="settings.autoUpdateCheck"
            :label="t('Check for updates automatically')"
          />
        </div>

        <div class="about__actions">
          <div class="about__version">
            <span class="about__label">{{ t('Current version') }}</span>
            <span class="about__value">v{{ appInfo?.version ?? '—' }}</span>
          </div>
          <button
            class="about__check"
            type="button"
            :disabled="
              updater.phase === 'checking' ||
              updater.phase === 'downloading' ||
              updater.phase === 'installing'
            "
            @click="checkForUpdates(true)"
          >
            {{ updater.phase === 'checking' ? t('Checking…') : t('Check for updates') }}
          </button>
        </div>

        <p v-if="updateFeedback" class="about__feedback">{{ updateFeedback }}</p>
      </div>
    </section>
  </section>
</template>

<style scoped>
.settings {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 36px 40px 52px;
  max-width: 1040px;
  animation: settings-in var(--motion-base) var(--flux-ease) both;
}

@keyframes settings-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.settings__head {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 8px;
}

.settings__title {
  font-size: 34px;
  letter-spacing: -0.035em;
}

.settings__sub {
  font-size: 12.5px;
  color: var(--text-muted);
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 20px 22px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.028), rgba(255, 255, 255, 0.012));
  border: 1px solid var(--border-hairline);
  animation: panel-in var(--motion-base) var(--flux-ease) both;
}

.panel:nth-of-type(2) {
  animation-delay: 30ms;
}

.panel:nth-of-type(3) {
  animation-delay: 60ms;
}

.panel:nth-of-type(4) {
  animation-delay: 90ms;
}

@keyframes panel-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.panel__head h2 {
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.panel__head p {
  margin-top: 3px;
  font-size: 12px;
  color: var(--text-dim);
}

/* Themes */
.themes {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.theme {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 8px;
  border-radius: 12px;
  text-align: left;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--border-hairline);
  transition:
    transform var(--motion-base) var(--flux-ease),
    border-color var(--motion-base) ease,
    background var(--motion-base) ease,
    box-shadow var(--motion-base) ease;
  animation: theme-in var(--motion-base) var(--flux-ease) both;
  animation-delay: min(calc(var(--i) * 20ms), 120ms);
}

@keyframes theme-in {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.theme:hover {
  transform: translateY(-2px);
  border-color: var(--border-hairline-strong);
  background: rgba(255, 255, 255, 0.045);
}

.theme--active {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent), 0 10px 26px -18px var(--accent-glow);
}

.theme__preview {
  position: relative;
  display: block;
  height: 58px;
  border-radius: 8px;
  overflow: hidden;
  background: var(--swatch-base);
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.theme__rail {
  position: absolute;
  inset: 0 auto 0 0;
  width: 16px;
  background: color-mix(in srgb, var(--swatch-base) 70%, #fff 8%);
  border-right: 1px solid rgba(255, 255, 255, 0.05);
}

.theme__card {
  position: absolute;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--swatch-base) 78%, #fff 12%);
}

.theme__card--one {
  left: 24px;
  top: 10px;
}

.theme__card--two {
  left: 50px;
  top: 10px;
  opacity: 0.7;
}

.theme__accent {
  position: absolute;
  left: 24px;
  bottom: 9px;
  width: 34px;
  height: 3px;
  border-radius: 999px;
  background: var(--swatch-accent);
  box-shadow: 0 0 10px var(--swatch-accent);
}

.theme__meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.theme__name {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.theme__tagline {
  font-size: 10px;
  color: var(--text-dim);
}

.theme__check {
  position: absolute;
  top: 13px;
  right: 13px;
  display: grid;
  place-items: center;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  color: var(--accent-ink);
  background: var(--accent);
  box-shadow: 0 2px 8px -2px rgba(0, 0, 0, 0.7);
}

/* Rows */
.rows {
  display: flex;
  flex-direction: column;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 22px;
  padding: 12px 2px;
  border-top: 1px solid var(--border-hairline);
}

.row:first-child {
  border-top: 0;
  padding-top: 2px;
}

.row__copy {
  min-width: 0;
}

.row__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.row__hint {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--text-dim);
}

/* ListenBrainz */
.lb__title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.lb__secret {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}

.lb__masked {
  padding: 7px 10px;
  border-radius: 8px;
  font-size: 11.5px;
  letter-spacing: 0.08em;
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--border-hairline);
}

.lb__input {
  width: 230px;
  padding: 7px 10px;
  border-radius: 8px;
  font-size: 11.5px;
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--border-hairline);
}

.lb__input--server {
  width: 280px;
}

.lb__input:focus {
  outline: none;
  border-color: var(--accent);
}

.lb__button {
  padding: 7px 12px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border-hairline);
  cursor: pointer;
  transition:
    background var(--motion-quick) ease,
    color var(--motion-quick) ease;
}

.lb__button:hover:not(:disabled) {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.09);
}

.lb__button--accent {
  color: #fff;
  background: var(--accent);
  border-color: transparent;
}

.lb__button--accent:hover:not(:disabled) {
  color: #fff;
  background: var(--accent);
  filter: brightness(1.08);
}

.lb__button:disabled {
  opacity: 0.5;
  cursor: default;
}

.lb__queue {
  font-size: 11.5px;
  color: var(--text-muted);
}

/* Crossfade slider: Off, 2, 4, 6, 8, 12 seconds */
.crossfade {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 210px;
}

.crossfade__range {
  flex: 1;
  min-width: 0;
  height: 18px;
  accent-color: var(--accent);
  cursor: pointer;
}

.crossfade__value {
  width: 34px;
  flex: 0 0 34px;
  text-align: right;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

/* Segmented control */
.segmented {
  display: flex;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid var(--border-hairline);
}

.segmented__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  padding: 6px 12px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 550;
  color: var(--text-muted);
  transition:
    background var(--motion-base) ease,
    color var(--motion-base) ease;
}

.segmented__item:hover {
  color: var(--text-primary);
}

.segmented__item--active {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.1);
  box-shadow: 0 2px 8px -4px rgba(0, 0, 0, 0.8);
}

.segmented__hint {
  font-size: 9.5px;
  color: var(--text-dim);
}

/* Action */
.action {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.action__button {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  height: 36px;
  padding: 0 16px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid var(--border-hairline-strong);
  transition:
    transform var(--motion-base) var(--flux-ease),
    background var(--motion-base) ease,
    opacity var(--motion-base) ease;
}

.action__button:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.12);
}

.action__button:active:not(:disabled) {
  transform: scale(0.97);
}

.action__button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.action__spin {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.action__feedback {
  font-size: 11.5px;
  color: var(--accent);
}

.action__confirm {
  font-size: 12px;
  color: var(--text-muted);
}

.action__button--danger {
  color: #ff8b98;
  background: rgba(244, 63, 94, 0.1);
  border-color: rgba(244, 63, 94, 0.28);
}

.action__button--danger:hover:not(:disabled) {
  background: rgba(244, 63, 94, 0.18);
}

/* Shortcuts */
.keys {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  overflow: hidden;
  border-radius: 12px;
  background: var(--border-hairline);
  border: 1px solid var(--border-hairline);
}

.keys__row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 10px 13px;
  background: var(--bg-card);
}

.keys__combo {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: 0 0 auto;
  min-width: 84px;
}

.keys__combo kbd {
  display: inline-grid;
  place-items: center;
  min-width: 22px;
  height: 21px;
  padding: 0 6px;
  border-radius: 5px;
  font-family: inherit;
  font-size: 10.5px;
  font-weight: 650;
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid var(--border-hairline-strong);
}

.keys__action {
  font-size: 12px;
  color: var(--text-muted);
}

/* Privacy and diagnostics */
.diagnostics {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 14px;
  border-top: 1px solid var(--border-hairline);
}

.diagnostics__copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.diagnostics__path {
  font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
  font-size: 11px;
  color: var(--text-dim);
  overflow-wrap: anywhere;
}

.diagnostics__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

/* Account */
.account {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.account__item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.028);
  border: 1px solid var(--border-hairline);
}

.account__label {
  font-size: 9.5px;
  font-weight: 650;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.account__value {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.account__value--status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--accent);
}

.account__actions {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.signout,
.signin {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 16px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  transition:
    transform var(--motion-base) var(--flux-ease),
    background var(--motion-base) ease,
    filter var(--motion-base) ease;
}

.signout {
  color: #ff8b98;
  background: rgba(244, 63, 94, 0.1);
  border: 1px solid rgba(244, 63, 94, 0.28);
}

.signout:hover {
  background: rgba(244, 63, 94, 0.18);
}

.signin {
  color: #0a0b10;
  background: var(--text-primary);
}

.signin:hover {
  filter: brightness(1.05);
}

.signout:active,
.signin:active {
  transform: scale(0.97);
}

.signout:focus-visible,
.signin:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 2px;
}

.account__note {
  font-size: 11px;
  color: var(--text-dim);
}

/* About */
.about__update {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.about__update .row {
  border-top: 1px solid var(--border-hairline);
  padding-top: 14px;
}

.about__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.about__version {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.about__check {
  padding: 7px 13px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.055);
  border: 1px solid var(--border-hairline);
  cursor: pointer;
  transition:
    background var(--motion-quick) ease,
    border-color var(--motion-quick) ease;
}

.about__check:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.1);
}

.about__check:disabled {
  opacity: 0.55;
  cursor: default;
}

.about__feedback {
  font-size: 11.5px;
  color: var(--text-muted);
}

.about__brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.about__mark {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  color: var(--text-primary);
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.03));
  border: 1px solid var(--border-hairline-strong);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
}

.about__name {
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -0.015em;
}

.about__sub {
  font-size: 11.5px;
  color: var(--text-dim);
}

.about__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  overflow: hidden;
  border-radius: 12px;
  background: var(--border-hairline);
  border: 1px solid var(--border-hairline);
}

.about__item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 11px 13px;
  background: var(--bg-card);
}

.about__label {
  font-size: 10.5px;
  color: var(--text-dim);
}

.about__value {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
}

/* Accent colour */
.accent-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 16px;
  border-top: 1px solid var(--border-hairline);
}

.accent-block__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.accent-block__hint {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--text-dim);
}

@media (max-width: 980px) {
  .themes {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .account {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .about__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .themes {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .row {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
  }

  .keys {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
