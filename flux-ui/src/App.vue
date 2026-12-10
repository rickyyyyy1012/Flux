<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'

import AppSidebar from '@/components/AppSidebar.vue'
import PlayerBar from '@/components/PlayerBar.vue'
import TitleBar from '@/components/TitleBar.vue'
import { startDiscordPresence } from '@/services/discordPresence'
import { isHost } from '@/services/ipc'
import { startListeningTracker } from '@/services/listeningTracker'
import { useAuthStore } from '@/stores/auth'
// Instantiating the store applies the saved theme before the first paint.
import { useSettingsStore } from '@/stores/settings'

const route = useRoute()
const auth = useAuthStore()
useSettingsStore()
const scroller = ref<HTMLElement | null>(null)

onMounted(() => {
  void auth.bootstrap()
  startDiscordPresence()
  startListeningTracker()
})

watch(
  () => route.fullPath,
  () => {
    scroller.value?.scrollTo({ top: 0, behavior: 'auto' })
    document.title = route.name === 'playlist' ? 'Flux' : `Flux — ${String(route.meta.title ?? '')}`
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
</style>
