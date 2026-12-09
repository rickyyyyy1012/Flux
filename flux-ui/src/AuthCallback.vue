<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { requestDeveloperToken } from '@/services/ipc'
import { music } from '@/services/musickit'

/**
 * Apple returns to this page inside the authorization popup. The token arrives in
 * the location hash, and MusicKit reads it when it is configured, then posts it to
 * the window that opened the popup. The router must not run here: createWebHashHistory
 * would replace the token hash with "#/".
 */

const message = ref('Completing sign in…')

onMounted(async () => {
  try {
    const token = await requestDeveloperToken()
    await music.configure({ developerToken: token?.token })
    message.value = 'Sign in complete. This window will close.'
    window.setTimeout(() => window.close(), 800)
  } catch (cause) {
    message.value = cause instanceof Error ? cause.message : 'Sign in could not finish.'
  }
})
</script>

<template>
  <div class="callback">
    <div class="callback__card">
      <span class="callback__mark">Flux</span>
      <p class="callback__text">{{ message }}</p>
    </div>
  </div>
</template>

<style scoped>
.callback {
  display: grid;
  place-items: center;
  min-height: 100vh;
  background: #090a0f;
  color: #f4f5f8;
  font-family: 'Segoe UI', system-ui, sans-serif;
}

.callback__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.callback__mark {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #5c6273;
}

.callback__text {
  font-size: 13px;
  color: #8b91a1;
}
</style>
