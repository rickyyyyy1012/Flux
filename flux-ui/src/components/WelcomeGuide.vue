<script setup lang="ts">
import {
  ChartColumn,
  CircleHelp,
  Heart,
  ListMusic,
  Check,
  AudioLines,
} from 'lucide-vue-next'
import { nextTick, onMounted, ref, watch } from 'vue'

import AccentPicker from './AccentPicker.vue'
import FluxMark from './FluxMark.vue'
import { t } from '@/i18n'
import { isHost } from '@/services/ipc'
import { useAuthStore } from '@/stores/auth'
import { THEMES, useSettingsStore } from '@/stores/settings'
import { useUiStore } from '@/stores/ui'
import { isDemoMode } from '@/utils/demoMode'

/** Four short screens, shown once on the first start and replayable in Settings. */
const TOTAL = 4

const auth = useAuthStore()
const settings = useSettingsStore()
const ui = useUiStore()

const step = ref(0)
const card = ref<HTMLElement | null>(null)
const primary = ref<HTMLButtonElement | null>(null)
/** The demo page runs sample data, so it says sign-in is not real. */
const demo = isDemoMode() || !isHost

const KEY_TIPS = [
  { keys: ['Space'], label: 'Play or pause' },
  { keys: ['←', '→'], label: 'Back or forward 5 seconds' },
  { keys: ['Ctrl', '→'], label: 'Next song' },
  { keys: ['Ctrl', 'K'], label: 'Open the search box' },
]

const PLACES = [
  { icon: Heart, title: 'Liked Songs', note: 'In the sidebar, under Library.' },
  { icon: ListMusic, title: 'Queue', note: 'In the player bar, beside the volume. It shows what plays next.' },
  { icon: ChartColumn, title: 'Your listening', note: 'In the sidebar. It counts plays, artists and albums.' },
  { icon: CircleHelp, title: 'Help', note: 'At the bottom of the sidebar. Short answers to common questions.' },
]

onMounted(() => {
  void nextTick(() => primary.value?.focus())
})

// Each new screen starts on its main button, so Enter moves on.
watch(step, () => {
  void nextTick(() => primary.value?.focus())
})

function next(): void {
  if (step.value < TOTAL - 1) {
    step.value += 1
    return
  }
  finish('done')
}

function back(): void {
  if (step.value > 0) step.value -= 1
}

function finish(reason: 'done' | 'skip'): void {
  settings.guideFinished = true
  ui.closeGuide()
  ui.showToast(reason === 'done' ? t('Welcome guide done') : t('Welcome guide skipped'))
}

/** Esc skips, and Tab never leaves the guide while it is open. */
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    finish('skip')
    return
  }
  if (event.key !== 'Tab' || !card.value) return

  const items = [...card.value.querySelectorAll<HTMLElement>('button, [href], input')].filter(
    (element) => !element.hasAttribute('disabled') && element.offsetParent !== null,
  )
  if (!items.length) return

  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement as HTMLElement | null

  if (event.shiftKey && (active === first || !card.value.contains(active))) {
    event.preventDefault()
    last.focus()
    return
  }
  if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}
</script>

<template>
  <div class="guide" role="presentation" @keydown="onKeydown">
    <div
      ref="card"
      class="guide__card"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
    >
      <header class="guide__head">
        <span class="guide__mark">
          <FluxMark :size="14" />
        </span>
        <span class="guide__brand">Flux</span>
        <span class="guide__count">{{ t('{current} of {total}', { current: step + 1, total: TOTAL }) }}</span>
      </header>

      <div class="guide__body">
        <section v-if="step === 0" class="step">
          <h2 id="guide-title" class="step__title">{{ t('Welcome to Flux') }}</h2>
          <p class="step__text">
            {{ t('Flux plays Apple Music on this computer. Sign in once to load your library and your playlists.') }}
          </p>
          <div class="step__signin">
            <button
              v-if="!auth.isSignedIn"
              class="step__action"
              type="button"
              :disabled="auth.signingIn"
              @click="auth.signIn()"
            >
              <AudioLines :size="15" :stroke-width="2" />
              <span>{{ auth.signingIn ? t('Opening Apple Music…') : t('Sign in to Apple Music') }}</span>
            </button>
            <p v-else class="step__done">
              <Check :size="14" :stroke-width="2.4" />
              <span>{{ t('Signed in as {name}', { name: auth.displayLabel }) }}</span>
            </p>
            <p v-if="demo" class="step__note">
              {{ t('This is the demo. It does not sign in to Apple Music for real.') }}
            </p>
          </div>
        </section>

        <section v-else-if="step === 1" class="step">
          <h2 id="guide-title" class="step__title">{{ t('Make it yours') }}</h2>
          <p class="step__text">
            {{ t('Pick a palette and an accent colour. You can change them any time.') }}
          </p>
          <div class="step__themes">
            <button
              v-for="item in THEMES"
              :key="item.id"
              class="swatch"
              :class="{ 'swatch--active': settings.theme === item.id }"
              type="button"
              :style="{ background: item.base, borderColor: item.accent }"
              :aria-pressed="settings.theme === item.id"
              :title="item.name"
              :aria-label="t('{name} theme', { name: item.name })"
              @click="settings.setTheme(item.id)"
            >
              <span class="swatch__dot" :style="{ background: item.accent }" />
            </button>
          </div>
          <AccentPicker compact />
        </section>

        <section v-else-if="step === 2" class="step">
          <h2 id="guide-title" class="step__title">{{ t('Keys that save time') }}</h2>
          <p class="step__text">
            {{ t('These work on every page. On a Mac, use Cmd in place of Ctrl.') }}
          </p>
          <ul class="keys">
            <li v-for="tip in KEY_TIPS" :key="tip.label" class="keys__row">
              <span class="keys__combo">
                <kbd v-for="key in tip.keys" :key="key">{{ key }}</kbd>
              </span>
              <span class="keys__label">{{ t(tip.label) }}</span>
            </li>
          </ul>
        </section>

        <section v-else class="step">
          <h2 id="guide-title" class="step__title">{{ t('Find your things') }}</h2>
          <p class="step__text">{{ t('Four places you will use often.') }}</p>
          <ul class="places">
            <li v-for="place in PLACES" :key="place.title" class="places__row">
              <span class="places__icon">
                <component :is="place.icon" :size="15" :stroke-width="1.9" />
              </span>
              <span class="places__copy">
                <span class="places__title">{{ t(place.title) }}</span>
                <span class="places__note">{{ t(place.note) }}</span>
              </span>
            </li>
          </ul>
        </section>
      </div>

      <footer class="guide__foot">
        <button class="guide__skip" type="button" @click="finish('skip')">{{ t('Skip') }}</button>
        <span class="guide__dots" aria-hidden="true">
          <span
            v-for="dot in TOTAL"
            :key="dot"
            class="guide__dot"
            :class="{ 'guide__dot--on': dot - 1 === step }"
          />
        </span>
        <button v-if="step > 0" class="guide__btn" type="button" @click="back">
          {{ t('Back') }}
        </button>
        <button ref="primary" class="guide__btn guide__btn--primary" type="button" @click="next">
          {{ step === TOTAL - 1 ? t('Done') : t('Next') }}
        </button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.guide {
  position: fixed;
  inset: 0;
  z-index: 65;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(4, 5, 9, 0.68);
  backdrop-filter: blur(8px);
}

.guide__card {
  display: flex;
  flex-direction: column;
  width: min(520px, 100%);
  border-radius: 16px;
  overflow: hidden;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 30px 70px -30px rgba(0, 0, 0, 0.95);
  animation: guide-in var(--motion-base) var(--flux-ease) both;
}

@keyframes guide-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.99);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.guide__head {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--flux-hairline);
  background: linear-gradient(120deg, var(--accent-soft), transparent 70%);
}

.guide__mark {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  color: var(--accent-ink);
  background: var(--accent);
}

.guide__brand {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.guide__count {
  margin-left: auto;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  color: var(--flux-text-dim);
}

.guide__body {
  padding: 20px 20px 18px;
  min-height: 208px;
}

.step {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.step__title {
  font-size: 20px;
  font-weight: 680;
  letter-spacing: -0.025em;
}

.step__text {
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--flux-text-muted);
}

.step__signin {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
}

.step__action {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 8px;
  height: 34px;
  padding: 0 16px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: var(--accent-ink);
  background: var(--accent);
  transition: filter var(--motion-quick) ease;
}

.step__action:hover:not(:disabled) {
  filter: brightness(1.07);
}

.step__action:disabled {
  opacity: 0.6;
  cursor: progress;
}

.step__done {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 600;
  color: var(--accent);
}

.step__note {
  font-size: 11px;
  line-height: 1.45;
  color: var(--flux-text-dim);
}

.step__themes {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 6px;
  margin: 2px 0 6px;
}

.swatch {
  position: relative;
  height: 26px;
  border-radius: 6px;
  border: 1px solid transparent;
  transition: transform var(--motion-quick) ease;
}

.swatch:hover {
  transform: translateY(-1px);
}

.swatch--active {
  box-shadow: 0 0 0 1px var(--accent);
}

.swatch__dot {
  position: absolute;
  left: 50%;
  bottom: 4px;
  width: 14px;
  height: 2px;
  border-radius: 999px;
  transform: translateX(-50%);
}

.keys,
.places {
  display: flex;
  flex-direction: column;
  gap: 1px;
  overflow: hidden;
  border-radius: 10px;
  background: var(--flux-hairline);
  border: 1px solid var(--flux-hairline);
}

.keys__row,
.places__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 11px;
  background: var(--bg-card);
}

.keys__combo {
  display: inline-flex;
  gap: 3px;
  min-width: 92px;
}

.keys__combo kbd {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 5px;
  font-family: inherit;
  font-size: 10px;
  font-weight: 650;
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid var(--border-hairline-strong);
}

.keys__label {
  font-size: 12px;
  color: var(--flux-text-muted);
}

.places__icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  border-radius: 7px;
  color: var(--accent);
  background: var(--accent-soft);
}

.places__copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.places__title {
  font-size: 12.5px;
  font-weight: 600;
}

.places__note {
  font-size: 11px;
  line-height: 1.4;
  color: var(--flux-text-dim);
}

.guide__foot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--flux-hairline);
  background: rgba(255, 255, 255, 0.014);
}

.guide__skip {
  font-size: 11.5px;
  color: var(--flux-text-dim);
  padding: 6px 4px;
}

.guide__skip:hover {
  color: var(--flux-text-muted);
}

.guide__dots {
  display: flex;
  gap: 4px;
  margin: 0 auto;
}

.guide__dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.16);
  transition: background var(--motion-base) ease;
}

.guide__dot--on {
  background: var(--accent);
}

.guide__btn {
  height: 30px;
  padding: 0 15px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--flux-text-muted);
  background: rgba(255, 255, 255, 0.06);
  transition:
    color var(--motion-quick) ease,
    background var(--motion-quick) ease;
}

.guide__btn:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.11);
}

.guide__btn--primary {
  color: var(--accent-ink);
  background: var(--accent);
}

.guide__btn--primary:hover {
  color: var(--accent-ink);
  background: var(--accent);
  filter: brightness(1.07);
}

.guide__skip:focus-visible,
.guide__btn:focus-visible,
.step__action:focus-visible,
.swatch:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 2px;
}
</style>
