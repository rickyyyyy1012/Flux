<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { t } from '@/i18n'
import { requestAppInfo, type AppInfo } from '@/services/ipc'

/** Short answers to the questions people ask first. */
const QUESTIONS = [
  {
    q: 'How do I sign in?',
    a: 'Press Sign in to Apple Music in the sidebar. An Apple page opens, and you approve Flux there. The sign-in stays on this computer. In the demo, signing in is not real.',
  },
  {
    q: 'How do I change the theme or the accent colour?',
    a: 'Open Settings and pick a palette in Appearance & Themes. The accent colour sits under the palettes. Ctrl+K and "Toggle theme" also switch the palette.',
  },
  {
    q: 'What are the keyboard shortcuts?',
    a: 'Space plays or pauses. ← and → move 5 seconds. Ctrl+→ and Ctrl+← change song. ↑ and ↓ change the volume. Ctrl+K opens the search box. Esc closes it. Settings lists every shortcut.',
  },
  {
    q: 'Where are my listening history and likes saved?',
    a: 'On this computer, in the app settings. Likes are a list that Flux keeps itself. Listening counts are kept the same way. Nothing of this goes into your Apple Music account.',
  },
  {
    q: 'Does the app send my data anywhere?',
    a: 'Flux sends your Apple Music token and library requests to Apple, and nothing else. There is no analytics. Discord Rich Presence is off until you turn it on, and then it shows the current song only.',
  },
  {
    q: 'How do I clear my data?',
    a: 'Settings › Your listening › Clear my listening history removes the counts. To remove likes, press the heart again on each song. Sign out removes the saved Apple Music session.',
  },
  {
    q: 'A song will not play. What do I do?',
    a: 'Check that you are signed in. Press play again. If the song still fails, open Settings and press Refresh Library & Clear Playlist Cache. A short notice above the player bar names the problem.',
  },
]

const appInfo = ref<AppInfo | null>(null)

onMounted(async () => {
  appInfo.value = await requestAppInfo()
})

const version = computed(() => appInfo.value?.version ?? '1')
</script>

<template>
  <section class="help view">
    <header class="help__head">
      <p class="eyebrow">{{ t('Guide') }}</p>
      <h1 class="help__title">{{ t('Help') }}</h1>
      <p class="help__sub">{{ t('Short answers. Open a question to read it.') }}</p>
    </header>

    <div class="qa-list">
      <details v-for="(item, index) in QUESTIONS" :key="item.q" class="qa">
        <summary class="qa__q">
          <span class="qa__index">{{ String(index + 1).padStart(2, '0') }}</span>
          <span class="qa__title">{{ t(item.q) }}</span>
        </summary>
        <p class="qa__a">{{ t(item.a) }}</p>
      </details>
    </div>

    <section class="about">
      <div class="about__row">
        <span class="about__label">{{ t('Version') }}</span>
        <span class="about__value">Flux v{{ version }}</span>
      </div>
      <div class="about__row">
        <span class="about__label">{{ t('Report a problem') }}</span>
        <a
          class="about__link"
          href="https://github.com/rickyyyyy1012/Flux/issues"
          target="_blank"
          rel="noreferrer"
        >
          {{ t('Open the issues page') }}
        </a>
      </div>
      <p class="about__note">
        {{ t('Say what you did, what you expected and what happened. The Settings page shows the versions to include.') }}
      </p>
    </section>
  </section>
</template>

<style scoped>
.help {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 36px 40px 52px;
  max-width: 780px;
}

.help__head {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 4px;
}

.help__title {
  font-size: 34px;
  letter-spacing: -0.035em;
}

.help__sub {
  font-size: 12.5px;
  color: var(--flux-text-muted);
}

.qa-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
  overflow: hidden;
  border-radius: 14px;
  background: var(--flux-hairline);
  border: 1px solid var(--flux-hairline);
}

.qa {
  background: var(--bg-card);
}

.qa__q {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 15px;
  cursor: pointer;
  list-style: none;
  font-size: 13px;
  font-weight: 550;
  color: var(--flux-text);
  transition: background var(--motion-quick) ease;
}

.qa__q::-webkit-details-marker {
  display: none;
}

.qa__q:hover {
  background: rgba(255, 255, 255, 0.03);
}

.qa__q::after {
  content: '+';
  margin-left: auto;
  font-size: 15px;
  font-weight: 500;
  color: var(--flux-text-dim);
}

.qa[open] .qa__q::after {
  content: '–';
  color: var(--accent);
}

.qa__q:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: -2px;
}

.qa__index {
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  color: var(--flux-text-dim);
}

.qa__a {
  padding: 0 15px 14px 41px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--flux-text-muted);
}

.about {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 18px;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.028), rgba(255, 255, 255, 0.012));
  border: 1px solid var(--border-hairline);
}

.about__row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12.5px;
}

.about__label {
  width: 132px;
  flex: 0 0 132px;
  color: var(--flux-text-dim);
}

.about__value {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.about__link {
  color: var(--flux-accent);
  text-decoration: none;
}

.about__link:hover {
  text-decoration: underline;
}

.about__link:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 2px;
}

.about__note {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--flux-text-dim);
}
</style>
