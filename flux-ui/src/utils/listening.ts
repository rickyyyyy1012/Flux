import type { Track } from '@/types'
import { t } from '@/i18n'

/**
 * Listening history, kept on this computer only.
 *
 * Every value is stored under one local day (YYYY-MM-DD) as an aggregate, so
 * the history stays small: a play count, a total time and one row per track.
 */

export interface TrackListening {
  title: string
  artist: string
  album: string
  plays: number
  ms: number
}

export interface DayListening {
  plays: number
  ms: number
  tracks: Record<string, TrackListening>
}

export type ListeningData = Record<string, DayListening>

export type ListeningRange = 'week' | 'month' | 'all'

/** Older days are dropped, so the saved history cannot grow without end. */
export const LISTENING_RETENTION_DAYS = 120

export interface ListeningEntry {
  name: string
  subtitle: string
  plays: number
  ms: number
}

export interface ListeningBar {
  date: string
  ms: number
  plays: number
}

export interface ListeningSummary {
  totalMs: number
  plays: number
  artists: number
  longestDay: { date: string; ms: number } | null
  bars: ListeningBar[]
  barDays: number
  topArtists: ListeningEntry[]
  topSongs: ListeningEntry[]
  topAlbums: ListeningEntry[]
}

/** The local calendar day, e.g. 2026-12-10. */
export function dayKey(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** A copy of the date, moved by whole days, so month ends stay correct. */
export function shiftDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

function emptyDay(): DayListening {
  return { plays: 0, ms: 0, tracks: {} }
}

function cloneDay(day: DayListening | undefined): DayListening {
  if (!day) return emptyDay()
  const tracks: Record<string, TrackListening> = {}
  for (const [id, entry] of Object.entries(day.tracks)) tracks[id] = { ...entry }
  return { plays: day.plays, ms: day.ms, tracks }
}

function withDay(data: ListeningData, key: string, day: DayListening): ListeningData {
  return { ...data, [key]: day }
}

function upsert(day: DayListening, track: Track): TrackListening {
  const entry = day.tracks[track.id] ?? {
    title: track.title,
    artist: track.artist,
    album: track.album,
    plays: 0,
    ms: 0,
  }
  const next: TrackListening = {
    title: track.title,
    artist: track.artist,
    album: track.album,
    plays: entry.plays,
    ms: entry.ms,
  }
  day.tracks[track.id] = next
  return next
}

/** One play of a track on a local day. */
export function addPlay(data: ListeningData, track: Track, date = new Date()): ListeningData {
  const key = dayKey(date)
  const day = cloneDay(data[key])
  upsert(day, track).plays += 1
  day.plays += 1
  return withDay(data, key, day)
}

/** Listened milliseconds for a track on a local day; ignores zero or less. */
export function addTime(
  data: ListeningData,
  track: Track,
  ms: number,
  date = new Date(),
): ListeningData {
  const rounded = Math.round(ms)
  if (!Number.isFinite(rounded) || rounded <= 0) return data
  const key = dayKey(date)
  const day = cloneDay(data[key])
  upsert(day, track).ms += rounded
  day.ms += rounded
  return withDay(data, key, day)
}

/** Drops days older than the retention window. */
export function prune(data: ListeningData, now = new Date()): ListeningData {
  const limit = dayKey(shiftDays(now, -(LISTENING_RETENTION_DAYS - 1)))
  const next: ListeningData = {}
  for (const [key, day] of Object.entries(data)) {
    if (key >= limit) next[key] = day
  }
  return next
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function parseDay(value: unknown): DayListening | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  if (!isCount(raw.plays) || !isCount(raw.ms)) return null
  const tracks: Record<string, TrackListening> = {}
  const rawTracks = raw.tracks && typeof raw.tracks === 'object' ? raw.tracks : {}
  for (const [id, entry] of Object.entries(rawTracks as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue
    const row = entry as Record<string, unknown>
    if (typeof row.title !== 'string' || typeof row.artist !== 'string') continue
    if (!isCount(row.plays) || !isCount(row.ms)) continue
    tracks[id] = {
      title: row.title,
      artist: row.artist,
      album: typeof row.album === 'string' ? row.album : '',
      plays: row.plays,
      ms: row.ms,
    }
  }
  return { plays: raw.plays, ms: raw.ms, tracks }
}

/** Reads saved history and keeps only well-formed days. */
export function parseListening(value: string | null): ListeningData {
  if (!value) return {}
  try {
    const raw = JSON.parse(value) as unknown
    if (!raw || typeof raw !== 'object') return {}
    const data: ListeningData = {}
    for (const [key, day] of Object.entries(raw as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue
      const parsed = parseDay(day)
      if (parsed) data[key] = parsed
    }
    return data
  } catch {
    return {}
  }
}

function rangeWindow(range: ListeningRange): number {
  return range === 'week' ? 7 : 30
}

function bump(
  map: Map<string, ListeningEntry>,
  key: string,
  name: string,
  subtitle: string,
  entry: TrackListening,
): void {
  const current = map.get(key) ?? { name, subtitle, plays: 0, ms: 0 }
  current.plays += entry.plays
  current.ms += entry.ms
  map.set(key, current)
}

function topEntries(map: Map<string, ListeningEntry>, limit = 5): ListeningEntry[] {
  return [...map.values()]
    .sort((a, b) => b.ms - a.ms || b.plays - a.plays || a.name.localeCompare(b.name))
    .slice(0, limit)
}

/** Everything the listening page shows for one range. */
export function summarise(
  data: ListeningData,
  range: ListeningRange,
  now = new Date(),
): ListeningSummary {
  const window = rangeWindow(range)
  const barDays = range === 'week' ? 7 : 30
  const limit = range === 'all' ? null : dayKey(shiftDays(now, -(window - 1)))

  const songs = new Map<string, ListeningEntry>()
  const artists = new Map<string, ListeningEntry>()
  const albums = new Map<string, ListeningEntry>()
  let totalMs = 0
  let plays = 0
  let longestDay: { date: string; ms: number } | null = null

  for (const [date, day] of Object.entries(data)) {
    if (limit && date < limit) continue
    totalMs += day.ms
    plays += day.plays
    if (day.ms > 0 && (!longestDay || day.ms > longestDay.ms)) longestDay = { date, ms: day.ms }
    for (const entry of Object.values(day.tracks)) {
      bump(songs, `${entry.title}\u0000${entry.artist}`, entry.title, entry.artist, entry)
      bump(artists, entry.artist, entry.artist, '', entry)
      const albumName = entry.album || t('Unknown album')
      bump(albums, albumName, albumName, entry.artist, entry)
    }
  }

  const bars: ListeningBar[] = []
  for (let offset = barDays - 1; offset >= 0; offset -= 1) {
    const key = dayKey(shiftDays(now, -offset))
    const day = data[key]
    bars.push({ date: key, ms: day?.ms ?? 0, plays: day?.plays ?? 0 })
  }

  return {
    totalMs,
    plays,
    artists: artists.size,
    longestDay,
    bars,
    barDays,
    topArtists: topEntries(artists),
    topSongs: topEntries(songs),
    topAlbums: topEntries(albums),
  }
}

/** "2 hr 14 min" style text for totals and rows, in the chosen language. */
export function formatListenTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return t('0 min')
  const minutes = Math.round(ms / 60_000)
  if (minutes < 1) return t('less than 1 min')
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return t('{minutes} min', { minutes: rest })
  if (rest === 0) return t('{hours} hr', { hours })
  return t('{hours} hr {minutes} min', { hours, minutes: rest })
}
