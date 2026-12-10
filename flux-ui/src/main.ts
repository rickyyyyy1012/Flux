import { createPinia } from 'pinia'
import { createApp } from 'vue'

import './styles/themes.css'
import './styles/base.css'

import App from './App.vue'
import AuthCallback from './AuthCallback.vue'
import { router } from './router'
import { installErrorHandling } from './services/errors'

/**
 * Apple's authorization popup returns with the MusicKit token in the location hash:
 * "#<base64 JSON>". MusicKit reads that hash when it is configured, so the router must
 * not run on this page. Running it would replace the hash with "#/".
 */
const isAuthCallback = /^#([A-Za-z0-9+/]{200,}={0,2})$/.test(window.location.hash)

const app = createApp(isAuthCallback ? AuthCallback : App)

app.use(createPinia())

if (!isAuthCallback) app.use(router)

// Hook the error handlers before the first component runs.
installErrorHandling(app)

app.mount('#app')
