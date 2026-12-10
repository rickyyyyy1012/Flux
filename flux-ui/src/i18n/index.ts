import { ref } from 'vue'

import { de } from './de'
import { en } from './en'

/**
 * A very small translation layer.
 *
 * The English text is the key: `t('Liked Songs')` returns "Liked Songs" and the
 * German file returns "Lieblingssongs". A missing entry falls back to English,
 * so the UI never shows a raw key.
 *
 * Add a language: copy `de.ts`, translate, add it to `DICTIONARIES` and to
 * `LOCALES` below.
 */

export type Locale = 'en' | 'de'

export interface LocaleOption {
  id: Locale
  /** The language name in that language. It is never translated. */
  name: string
  /** BCP 47 tag for dates and numbers. */
  tag: string
}

export const LOCALES: LocaleOption[] = [
  { id: 'en', name: 'English', tag: 'en' },
  { id: 'de', name: 'Deutsch', tag: 'de' },
]

const DICTIONARIES: Record<Locale, Record<string, string>> = { en, de }

/** The current language. Components read it through `t()`, so they update. */
export const locale = ref<Locale>('en')

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((item) => item.id === value)
}

export function setLocale(next: Locale): void {
  if (isLocale(next)) locale.value = next
}

/** The BCP 47 tag for `Intl` date, time and number formats. */
export function localeTag(): string {
  return LOCALES.find((item) => item.id === locale.value)?.tag ?? 'en'
}

function fill(text: string, params?: Record<string, string | number>): string {
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}

/** English text in, text for the current language out. */
export function t(text: string, params?: Record<string, string | number>): string {
  const dictionary = DICTIONARIES[locale.value] ?? en
  const translated = dictionary[text] ?? text
  return fill(translated, params)
}
