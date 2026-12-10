import { localeTag, t } from '@/i18n'

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00'
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const minutesText = hours > 0 ? minutes.toString().padStart(2, '0') : String(minutes)
  const prefix = hours > 0 ? `${hours}:` : ''
  return `${prefix}${minutesText}:${seconds.toString().padStart(2, '0')}`
}

/** Long lengths, e.g. "2 hr 14 min", in the chosen language. */
export function formatLongDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return t('0 min')
  const totalMinutes = Math.round(ms / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return t('{minutes} min', { minutes })
  if (minutes === 0) return t('{hours} hr', { hours })
  return t('{hours} hr {minutes} min', { hours, minutes })
}

export function greeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 5) return t('Good night')
  if (hour < 12) return t('Good morning')
  if (hour < 18) return t('Good afternoon')
  return t('Good evening')
}

/** Weekday, day and month in the chosen language. */
export function longDate(date = new Date()): string {
  return new Intl.DateTimeFormat(localeTag(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date)
}
