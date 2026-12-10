/**
 * Demo entry point. The fakes must be in place before any app module loads,
 * because `isHost` in services/ipc.ts is read once at import time. That is why
 * the app is started from a dynamic import below and why this file imports no
 * app module.
 */

import { installFakeHost } from './fakeHost'
import { installFakeMusicKit } from './fakeMusicKit'
import { seedDemoLikes } from './fixtures'

installFakeHost()
installFakeMusicKit()
// Sample likes must be saved before the settings store reads them.
seedDemoLikes()
// Tells the UI that this page runs on sample data, so the guide can say so.
;(window as unknown as { __fluxDemo?: boolean }).__fluxDemo = true

void import('./boot')
