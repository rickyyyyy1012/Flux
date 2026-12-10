/**
 * Demo entry point. The fakes must be in place before any app module loads,
 * because `isHost` in services/ipc.ts is read once at import time. That is why
 * the app is started from a dynamic import below.
 */

import { installFakeHost } from './fakeHost'
import { installFakeMusicKit } from './fakeMusicKit'
import { seedDemoLikes } from './fixtures'

installFakeHost()
installFakeMusicKit()
// Sample likes must be saved before the settings store reads them.
seedDemoLikes()

void import('./boot')
