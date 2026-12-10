import { createPinia } from 'pinia'
import { Quasar } from 'quasar'
import { createApp } from 'vue'

import 'quasar/dist/quasar.prod.css'
import '@/styles/themes.css'
import '@/styles/base.css'

import App from '@/App.vue'
import { router } from '@/router'
import { installErrorHandling } from '@/services/errors'
import { setLyricsProvider } from '@/services/lyrics'

import DemoPanel from './DemoPanel.vue'
import { installDemoListening } from './fakeListening'
import { demoLyricsProvider } from './lyrics'

// Sample listening numbers must be saved before the stores read them.
installDemoListening()
// Sample lyrics replace Apple's lyrics in the demo.
setLyricsProvider(demoLyricsProvider)

const pinia = createPinia()

const app = createApp(App)
app.use(pinia)
app.use(Quasar, {
  config: {
    brand: {
      primary: '#FA2D48',
      dark: '#11131A',
      'dark-page': '#090A0F',
    },
  },
})
app.use(router)
installErrorHandling(app)
app.mount('#app')

// The demo controls live in their own small app, so no app component changes.
const panelHost = document.getElementById('demo-panel')
if (panelHost) {
  const panel = createApp(DemoPanel)
  panel.use(pinia)
  panel.use(router)
  panel.mount(panelHost)
}
