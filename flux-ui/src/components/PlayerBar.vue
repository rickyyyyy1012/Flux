<script setup lang="ts">
import {
  Heart,
  ListMusic,
  MicVocal,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-vue-next'
import { computed } from 'vue'

import CoverArt from './CoverArt.vue'
import ExplicitBadge from './ExplicitBadge.vue'
import LyricsPanel from './LyricsPanel.vue'
import QueuePanel from './QueuePanel.vue'
import ScrubBar from './ScrubBar.vue'
import { t } from '@/i18n'
import { usePlayerStore } from '@/stores/player'
import { useSettingsStore } from '@/stores/settings'
import { useUiStore } from '@/stores/ui'
import { formatDuration } from '@/utils/format'

const player = usePlayerStore()
const settings = useSettingsStore()
const ui = useUiStore()

const queueCount = computed(() => player.upcoming.length)

const liked = computed(() =>
  player.currentTrack ? settings.isLiked(player.currentTrack) : false,
)
const likeLabel = computed(() => t(liked.value ? 'Remove like' : 'Like song'))

const seekMax = computed(() => Math.max(1000, player.durationMs))
const seekValue = computed(() => Math.min(player.positionMs, seekMax.value))
const volumePercent = computed(() => Math.round(player.volume * 100))

function onScrub(value: number | null): void {
  if (value === null || !player.hasQueue) return
  player.isScrubbing = true
  player.positionMs = value
}

function commitScrub(value: number | null): void {
  if (value === null || !player.hasQueue) return
  player.seekTo(value)
  player.isScrubbing = false
}

function onVolume(value: number | null): void {
  if (value === null) return
  player.setVolume(value / 100)
}
</script>

<template>
  <footer class="player">
    <!-- Playback errors float above the bar, so they never change its height. -->
    <Transition name="notice">
      <div
        v-if="player.error || player.restricted"
        class="notice"
        role="status"
        aria-live="polite"
      >
        <div class="notice__copy">
          <p class="notice__title">
            {{ player.restricted ? t('Explicit song') : t('Could not play this track') }}
          </p>
          <p v-if="player.restricted" class="notice__detail notice__detail--wrap">
            {{
              t(
                'Explicit songs are blocked for this account. Allow them at music.apple.com → Settings → Parental Controls → Content Restrictions → Music → Explicit.',
              )
            }}
          </p>
          <p v-else class="notice__detail">{{ player.error }}</p>
          <button
            v-if="player.restricted?.clean"
            class="notice__action"
            type="button"
            @click="player.playCleanVersion()"
          >
            {{ t('Play the clean version instead') }}
          </button>
        </div>
        <button
          class="notice__close"
          type="button"
          :aria-label="t('Dismiss playback error')"
          @click="player.dismissError()"
        >
          <X :size="13" :stroke-width="2" />
        </button>
      </div>
    </Transition>

    <!-- Left 25%: now playing -->
    <div class="player__now">
      <template v-if="player.currentTrack">
        <Transition name="art" mode="out-in">
          <div :key="player.currentTrack.id" class="player__art">
            <CoverArt
              :title="player.currentTrack.album"
              :hue="player.currentTrack.hue"
              :artwork-url="player.currentTrack.artworkUrl"
              :radius="8"
            />
          </div>
        </Transition>
        <div class="player__meta">
          <p class="player__title">
            <span class="player__name u-clip">{{ player.currentTrack.title }}</span>
            <ExplicitBadge v-if="player.currentTrack.explicit" />
          </p>
          <p class="player__artist u-clip">{{ player.currentTrack.artist }}</p>
        </div>
      </template>
      <div v-else class="player__idle">
        <span class="player__art player__art--empty" aria-hidden="true" />
        <div class="player__meta">
          <p class="player__title player__title--dim">{{ t('Nothing playing') }}</p>
          <p class="player__artist">{{ t('Pick a playlist to start') }}</p>
        </div>
      </div>
    </div>

    <!-- Center 50%: transport + scrub -->
    <div class="player__center">
      <div class="transport">
        <button
          class="transport__skip"
          type="button"
          :aria-label="t('Previous track')"
          :disabled="!player.hasQueue"
          @click="player.previous()"
        >
          <SkipBack :size="17" fill="currentColor" :stroke-width="0" />
        </button>

        <button
          class="transport__play"
          type="button"
          :aria-label="player.isPlaying ? t('Pause') : t('Play')"
          :disabled="!player.hasQueue"
          @click="player.toggle()"
        >
          <Pause v-if="player.isPlaying" :size="17" fill="currentColor" :stroke-width="0" />
          <Play v-else :size="17" fill="currentColor" class="transport__play-icon" />
        </button>

        <button
          class="transport__skip"
          type="button"
          :aria-label="t('Next track')"
          :disabled="!player.hasQueue"
          @click="player.next()"
        >
          <SkipForward :size="17" fill="currentColor" :stroke-width="0" />
        </button>
      </div>

      <div class="scrub">
        <span class="scrub__time">{{ formatDuration(player.positionMs) }}</span>
        <ScrubBar
          class="scrub__slider"
          :model-value="seekValue"
          :max="seekMax"
          :label="t('Track progress')"
          :disabled="!player.hasQueue"
          @input="onScrub"
          @change="commitScrub"
        />
        <span class="scrub__time scrub__time--right">{{ formatDuration(player.durationMs) }}</span>
      </div>
    </div>

    <!-- Right 25%: lyrics, queue, like, volume -->
    <div class="player__right">
      <button
        class="lyrics-button"
        :class="{ 'lyrics-button--on': ui.lyricsOpen }"
        type="button"
        :aria-label="t('Lyrics')"
        :aria-expanded="ui.lyricsOpen"
        :aria-pressed="ui.lyricsOpen"
        :title="t('Lyrics')"
        @click="ui.toggleLyrics()"
      >
        <MicVocal :size="17" :stroke-width="1.9" />
      </button>
      <button
        class="queue-button"
        :class="{ 'queue-button--on': ui.queueOpen }"
        type="button"
        :aria-label="t('Queue, {count} songs waiting', { count: queueCount })"
        :aria-expanded="ui.queueOpen"
        :title="t('Queue')"
        @click="ui.toggleQueue()"
      >
        <ListMusic :size="17" :stroke-width="1.9" />
        <span class="queue-button__count">{{ queueCount }}</span>
      </button>
      <button
        v-if="player.currentTrack"
        class="heart"
        :class="{ 'heart--on': liked }"
        type="button"
        :aria-label="likeLabel"
        :aria-pressed="liked"
        :title="likeLabel"
        @click="settings.toggleLike(player.currentTrack)"
      >
        <Heart :size="17" :stroke-width="1.9" :fill="liked ? 'currentColor' : 'none'" />
      </button>
      <button
        class="volume__button"
        type="button"
        :aria-label="player.isMuted ? t('Unmute') : t('Mute')"
        @click="player.toggleMute()"
      >
        <VolumeX v-if="player.isMuted" :size="17" :stroke-width="1.9" />
        <Volume2 v-else :size="17" :stroke-width="1.9" />
      </button>
      <ScrubBar
        class="volume__slider"
        :model-value="volumePercent"
        :max="100"
        :label="t('Volume')"
        @input="onVolume"
      />
    </div>

    <QueuePanel />
    <LyricsPanel />
  </footer>
</template>

<style scoped>
.player {
  display: grid;
  grid-template-columns: 25% 50% 25%;
  align-items: center;
  height: var(--flux-player);
  flex: 0 0 var(--flux-player);
  padding: 0 18px;
  background: rgba(12, 14, 20, 0.86);
  background: var(--bg-player);
  border-top: 1px solid var(--flux-hairline);
  backdrop-filter: blur(30px) saturate(140%);
  z-index: 20;
  position: relative;
  transition: background-color 0.35s ease;
}

/* Playback error notice */
.notice {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: min(460px, calc(100vw - 32px));
  padding: 8px 8px 8px 14px;
  border-radius: 11px;
  background: var(--bg-card);
  border: 1px solid var(--border-hairline-strong);
  box-shadow: 0 18px 40px -24px rgba(0, 0, 0, 0.95);
  transform: translateX(-50%);
}

.notice__copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.notice__title {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: -0.005em;
  color: var(--flux-text);
}

.notice__detail {
  max-width: 100%;
  overflow: hidden;
  font-size: 10.5px;
  line-height: 1.3;
  color: var(--flux-text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notice__detail--wrap {
  white-space: normal;
  overflow: visible;
}

.notice__action {
  margin-top: 4px;
  padding: 0;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--flux-accent);
  text-align: left;
}

.notice__action:hover {
  text-decoration: underline;
}

.notice__close {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  border-radius: 7px;
  color: var(--flux-text-dim);
  transition:
    background 0.16s ease,
    color 0.16s ease;
}

.notice__close:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--flux-text);
}

.notice-enter-active,
.notice-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.24s var(--flux-ease);
}

.notice-enter-from,
.notice-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}

/* Artwork changes crossfade instead of popping. */
.art-enter-active,
.art-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.26s var(--flux-ease);
}

.art-enter-from {
  opacity: 0;
  transform: translateY(4px) scale(0.94);
}

.art-leave-to {
  opacity: 0;
  transform: scale(0.96);
}

/* Left */
.player__now {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding-right: 16px;
}

.player__idle {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.player__art {
  width: 48px;
  height: 48px;
  flex: 0 0 48px;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 8px 20px -12px rgba(0, 0, 0, 0.9);
}

.player__art--empty {
  background: linear-gradient(150deg, #1a1d27, #101219);
  border: 1px solid var(--flux-hairline);
}

.player__meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}

.player__title {
  display: flex;
  align-items: center;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.player__name {
  min-width: 0;
}

.player__title--dim {
  color: var(--flux-text-muted);
  font-weight: 500;
}

.player__artist {
  font-size: 11.5px;
  color: var(--flux-text-muted);
}

/* Center */
.player__center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  padding: 0 12px;
}

.transport {
  display: flex;
  align-items: center;
  gap: 18px;
}

.transport__skip {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  color: var(--flux-text-muted);
  transition:
    color 0.16s ease,
    transform 0.16s var(--flux-ease),
    background 0.16s ease;
}

.transport__skip:hover:not(:disabled) {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.06);
}

.transport__skip:active:not(:disabled) {
  transform: scale(0.96);
}

.transport__play {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  color: #0a0b10;
  background: var(--flux-text);
  transition:
    transform 0.2s var(--flux-ease),
    box-shadow 0.2s ease,
    background 0.2s ease;
}

.transport__play:hover:not(:disabled) {
  transform: scale(1.07);
  background: #fff;
  box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.08), 0 8px 22px -10px rgba(255, 255, 255, 0.5);
}

.transport__play:active:not(:disabled) {
  transform: scale(0.96);
}

.transport__play-icon {
  margin-left: 2px;
}

.transport button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.scrub {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.scrub__time {
  width: 36px;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  color: var(--flux-text-dim);
  letter-spacing: 0.01em;
}

.scrub__time--right {
  text-align: right;
}

.scrub__slider {
  flex: 1;
  min-width: 0;
}

/* Right */
.player__right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-left: 16px;
}

.queue-button {
  display: flex;
  align-items: center;
  gap: 3px;
  height: 28px;
  padding: 0 7px 0 6px;
  border-radius: 999px;
  color: var(--flux-text-muted);
  transition:
    color 0.16s ease,
    background 0.16s ease;
}

.queue-button:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.06);
}

.queue-button--on {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.1);
}

.queue-button__count {
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  color: var(--flux-text-dim);
}

.queue-button:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.heart {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: var(--flux-text-muted);
  transition:
    color 0.16s ease,
    background 0.16s ease,
    transform 0.16s var(--flux-ease);
}

.heart:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.06);
  transform: scale(1.06);
}

.heart--on {
  color: var(--flux-accent);
}

.heart:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.volume__button {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: var(--flux-text-muted);
  transition:
    color 0.16s ease,
    background 0.16s ease;
}

.volume__button:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.06);
}

.lyrics-button {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: var(--flux-text-muted);
  transition:
    color 0.16s ease,
    background 0.16s ease;
}

.lyrics-button:hover {
  color: var(--flux-text);
  background: rgba(255, 255, 255, 0.06);
}

.lyrics-button--on {
  color: var(--flux-accent);
  background: rgba(255, 255, 255, 0.1);
}

.lyrics-button:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 1px;
}

.volume__slider {
  width: 96px;
  flex: 0 0 96px;
}


</style>
