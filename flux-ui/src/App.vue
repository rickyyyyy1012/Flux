<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'

import AppSidebar from '@/components/AppSidebar.vue'
import CommandPalette from '@/components/CommandPalette.vue'
import ErrorToast from '@/components/ErrorToast.vue'
import LyricsFullScreen from '@/components/LyricsFullScreen.vue'
import PlayerBar from '@/components/PlayerBar.vue'
import TitleBar from '@/components/TitleBar.vue'
import TrayHint from '@/components/TrayHint.vue'
import UpdateToast from '@/components/UpdateToast.vue'
import WelcomeGuide from '@/components/WelcomeGuide.vue'
import { t } from '@/i18n'
import { startCrossfade } from '@/services/crossfade'
import { startDiscordPresence } from '@/services/discordPresence'
import { isHost } from '@/services/ipc'
import { startListeningTracker } from '@/services/listeningTracker'
import { startScrobbler } from '@/services/listenbrainz'
import { startMediaSession } from '@/services/mediaSession'
import { startMiniPlayerBridge } from '@/services/miniPlayer'
import { startGlobalShortcuts } from '@/services/shortcuts'
import { startTrayCommands } from '@/services/tray'
import { startUpdater } from '@/services/updater'
import { useAuthStore } from '@/stores/auth'
// Instantiating the store applies the saved theme before the first paint.
import { useSettingsStore } from '@/stores/settings'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const auth = useAuthStore()
const ui = useUiStore()
const settings = useSettingsStore()
const scroller = ref<HTMLElement | null>(null)

onMounted(() => {
  void auth.bootstrap()
  startDiscordPresence()
  startListeningTracker()
  startScrobbler()
  startGlobalShortcuts()
  startTrayCommands()
  startMediaSession()
  startMiniPlayerBridge()
  startCrossfade()
  startUpdater()
  // First start only: the guide saves "finished" so it never opens again.
  if (!settings.guideFinished) ui.openGuide()
})

watch(
  () => route.fullPath,
  () => {
    scroller.value?.scrollTo({ top: 0, behavior: 'auto' })
    document.title =
      route.name === 'playlist' ? 'Flux' : `Flux — ${t(String(route.meta.title ?? ''))}`
  },
)
</script>

<template>
  <div class="shell">
    <TitleBar v-if="isHost" />

    <div class="shell__body">
      <AppSidebar />

      <main ref="scroller" class="shell__main">
        <RouterView v-slot="{ Component }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="route.fullPath" />
          </Transition>
        </RouterView>
      </main>
    </div>

    <PlayerBar />
    <CommandPalette />
    <LyricsFullScreen v-if="ui.lyricsFull" />
    <Transition name="dialog">
      <WelcomeGuide v-if="ui.guideOpen" />
    </Transition>
    <ErrorToast />
    <UpdateToast />
    <TrayHint />

    <!-- Shortcut feedback for volume, seek, mute and theme changes. -->
    <Transition name="toast">
      <p v-if="ui.toast" class="toast" role="status" aria-live="polite">{{ ui.toast }}</p>
    </Transition>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  background: var(--flux-bg);
  overflow: hidden;
}

.shell__body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.shell__main {
  position: relative;
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  background:
    radial-gradient(120% 80% at 50% -20%, var(--accent-soft) 0%, transparent 60%),
    var(--flux-bg);
  transition: background-color 0.35s ease;
}

.toast {
  position: fixed;
  left: 50%;
  bottom: calc(var(--flux-player) + 16px);
  z-index: 55;
  padding: 7px 14px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--text-primary);
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 14px 34px -20px rgba(0, 0, 0, 0.95);
  transform: translateX(-50%);
  pointer-events: none;
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity var(--motion-base) ease,
    transform var(--motion-base) var(--flux-ease);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}
</style>
