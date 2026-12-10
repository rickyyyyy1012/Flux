<script setup lang="ts">
import { ChartColumn, Clock, Flame, ListMusic, Users } from 'lucide-vue-next'
import { computed, ref } from 'vue'

import { localeTag, t } from '@/i18n'
import { useListeningStore } from '@/stores/listening'
import { formatListenTime, summarise, type ListeningRange } from '@/utils/listening'

const listening = useListeningStore()
const range = ref<ListeningRange>('week')

const RANGES: { value: ListeningRange; label: string }[] = [
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All time' },
]

const summary = computed(() => summarise(listening.data, range.value))
const hasPlays = computed(() => summary.value.plays > 0)
const peak = computed(() => Math.max(1, ...summary.value.bars.map((bar) => bar.ms)))
const chartTitle = computed(() =>
  range.value === 'week' ? t('Last 7 days') : t('Last 30 days'),
)
const rangeLabel = computed(() =>
  t(RANGES.find((option) => option.value === range.value)?.label ?? '').toLowerCase(),
)

function barHeight(ms: number): string {
  return `${Math.round((ms / peak.value) * 100)}%`
}

function shortDay(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(localeTag(), { weekday: 'short' })
}

function longDay(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(localeTag(), {
    day: 'numeric',
    month: 'short',
  })
}

function barTitle(date: string, ms: number): string {
  return `${longDay(date)}: ${formatListenTime(ms)}`
}

function playsLabel(count: number): string {
  return count === 1 ? t('1 play') : t('{count} plays', { count })
}

const cards = computed(() => [
  {
    icon: Clock,
    label: t('Listening time'),
    value: formatListenTime(summary.value.totalMs),
    hint: rangeLabel.value,
  },
  {
    icon: ListMusic,
    label: t('Plays'),
    value: String(summary.value.plays),
    hint: t('tracks started'),
  },
  {
    icon: Users,
    label: t('Different artists'),
    value: String(summary.value.artists),
    hint: rangeLabel.value,
  },
  {
    icon: Flame,
    label: t('Longest day'),
    value: summary.value.longestDay ? longDay(summary.value.longestDay.date) : '—',
    hint: summary.value.longestDay
      ? formatListenTime(summary.value.longestDay.ms)
      : t('nothing counted yet'),
  },
])

const emptyTitle = computed(() => {
  if (range.value === 'week') return t('No plays this week yet')
  if (range.value === 'month') return t('No plays this month yet')
  return t('Nothing counted yet')
})
</script>

<template>
  <section class="listening view">
    <header class="listening__head">
      <p class="eyebrow">{{ t('Listening') }}</p>
      <h1 class="listening__title">{{ t('Your listening') }}</h1>
      <p class="listening__sub">
        {{ t('Counted while tracks play, and saved on this computer only.') }}
      </p>
    </header>

    <div class="range" role="group" :aria-label="t('Time range')">
      <button
        v-for="option in RANGES"
        :key="option.value"
        class="range__item"
        :class="{ 'range__item--active': range === option.value }"
        type="button"
        :aria-pressed="range === option.value"
        @click="range = option.value"
      >
        {{ t(option.label) }}
      </button>
    </div>

    <template v-if="hasPlays">
      <div class="cards">
        <div v-for="card in cards" :key="card.label" class="card">
          <span class="card__label">
            <component :is="card.icon" :size="12" :stroke-width="2" />
            {{ card.label }}
          </span>
          <span class="card__value">{{ card.value }}</span>
          <span class="card__hint">{{ card.hint }}</span>
        </div>
      </div>

      <section class="panel">
        <div class="panel__head">
          <h2>{{ chartTitle }}</h2>
          <p>{{ t('Time listened per day.') }}</p>
        </div>
        <div class="chart" :class="{ 'chart--dense': summary.barDays > 7 }">
          <div
            v-for="(bar, position) in summary.bars"
            :key="bar.date"
            class="chart__col"
            :title="barTitle(bar.date, bar.ms)"
          >
            <span
              class="chart__bar"
              :class="{ 'chart__bar--empty': bar.ms === 0 }"
              :style="{ height: barHeight(bar.ms) }"
            />
            <span v-if="summary.barDays === 7 || position % 5 === 0" class="chart__label">
              {{ shortDay(bar.date) }}
            </span>
          </div>
        </div>
      </section>

      <div class="tops">
        <section class="panel">
          <div class="panel__head">
            <h2>{{ t('Top artists') }}</h2>
          </div>
          <ol class="top">
            <li v-for="(entry, position) in summary.topArtists" :key="entry.name" class="top__row">
              <span class="top__rank">{{ position + 1 }}</span>
              <span class="top__copy">
                <span class="top__name u-clip">{{ entry.name }}</span>
                <span class="top__sub">{{ playsLabel(entry.plays) }}</span>
              </span>
              <span class="top__time">{{ formatListenTime(entry.ms) }}</span>
            </li>
          </ol>
        </section>

        <section class="panel">
          <div class="panel__head">
            <h2>{{ t('Top songs') }}</h2>
          </div>
          <ol class="top">
            <li v-for="(entry, position) in summary.topSongs" :key="entry.name + entry.subtitle" class="top__row">
              <span class="top__rank">{{ position + 1 }}</span>
              <span class="top__copy">
                <span class="top__name u-clip">{{ entry.name }}</span>
                <span class="top__sub u-clip">{{ entry.subtitle }} · {{ playsLabel(entry.plays) }}</span>
              </span>
              <span class="top__time">{{ formatListenTime(entry.ms) }}</span>
            </li>
          </ol>
        </section>

        <section class="panel">
          <div class="panel__head">
            <h2>{{ t('Top albums') }}</h2>
          </div>
          <ol class="top">
            <li v-for="(entry, position) in summary.topAlbums" :key="entry.name" class="top__row">
              <span class="top__rank">{{ position + 1 }}</span>
              <span class="top__copy">
                <span class="top__name u-clip">{{ entry.name }}</span>
                <span class="top__sub u-clip">{{ entry.subtitle }} · {{ playsLabel(entry.plays) }}</span>
              </span>
              <span class="top__time">{{ formatListenTime(entry.ms) }}</span>
            </li>
          </ol>
        </section>
      </div>
    </template>

    <section v-else class="panel listening__empty">
      <span class="listening__empty-mark">
        <ChartColumn :size="20" :stroke-width="1.8" />
      </span>
      <h2>{{ emptyTitle }}</h2>
      <p>
        {{
          t(
            'Start a track and your plays will show up here. Time counts only while the music plays, so a pause adds nothing.',
          )
        }}
      </p>
    </section>
  </section>
</template>

<style scoped>
.listening {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 36px 40px 52px;
  max-width: 1180px;
}

.listening__head {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.listening__title {
  font-size: 34px;
  letter-spacing: -0.035em;
}

.listening__sub {
  font-size: 12.5px;
  color: var(--text-muted);
}

/* Range switch */
.range {
  display: flex;
  gap: 2px;
  align-self: flex-start;
  padding: 3px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid var(--border-hairline);
}

.range__item {
  padding: 6px 13px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 550;
  color: var(--text-muted);
  transition:
    background var(--motion-base) ease,
    color var(--motion-base) ease;
}

.range__item:hover {
  color: var(--text-primary);
}

.range__item--active {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.1);
  box-shadow: 0 2px 8px -4px rgba(0, 0, 0, 0.8);
}

.range__item:focus-visible {
  outline: 2px solid var(--flux-focus);
  outline-offset: 2px;
}

/* Summary cards */
.cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 13px 15px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.028);
  border: 1px solid var(--border-hairline);
}

.card__label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 9.5px;
  font-weight: 650;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.card__value {
  font-size: 20px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  color: var(--text-primary);
}

.card__hint {
  font-size: 11px;
  color: var(--text-dim);
}

/* Panels */
.panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  padding: 18px 20px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.028), rgba(255, 255, 255, 0.012));
  border: 1px solid var(--border-hairline);
}

.panel__head h2 {
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.panel__head p {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--text-dim);
}

/* Bar chart */
.chart {
  display: flex;
  align-items: stretch;
  gap: 8px;
  height: 150px;
}

.chart--dense {
  gap: 3px;
}

.chart__col {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: flex-end;
  align-items: stretch;
  gap: 6px;
  min-width: 0;
}

.chart__bar {
  display: block;
  min-height: 3px;
  border-radius: 4px 4px 2px 2px;
  background: linear-gradient(180deg, var(--accent), var(--accent-line));
  box-shadow: 0 0 12px -6px var(--accent-glow);
  transition: height 0.25s var(--flux-ease);
}

.chart__bar--empty {
  background: rgba(255, 255, 255, 0.07);
  box-shadow: none;
}

.chart__label {
  overflow: hidden;
  font-size: 9.5px;
  text-align: center;
  text-overflow: clip;
  white-space: nowrap;
  color: var(--text-dim);
}

/* Top lists */
.tops {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.top {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.top__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 2px;
  border-top: 1px solid var(--border-hairline);
}

.top__row:first-child {
  border-top: 0;
  padding-top: 0;
}

.top__rank {
  width: 14px;
  flex: 0 0 14px;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  color: var(--text-dim);
}

.top__copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.top__name {
  font-size: 12.5px;
  font-weight: 550;
  color: var(--text-primary);
}

.top__sub {
  font-size: 10.5px;
  color: var(--text-dim);
}

.top__time {
  flex: 0 0 auto;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

/* Empty state */
.listening__empty {
  align-items: center;
  gap: 8px;
  padding: 44px 24px;
  text-align: center;
}

.listening__empty-mark {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-bottom: 4px;
  border-radius: 12px;
  color: var(--flux-accent);
  background: var(--accent-soft);
}

.listening__empty p {
  max-width: 420px;
  font-size: 12.5px;
  color: var(--text-muted);
}

@media (max-width: 980px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .tops {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
