import { defineStore } from 'pinia'
import { ref } from 'vue'

import type { Track } from '@/types'
import {
  addPlay,
  addTime,
  parseListening,
  prune,
  type ListeningData,
} from '@/utils/listening'

/** Local only: the history never leaves this computer. */
export const LISTENING_STORAGE_KEY = 'flux:listening'

function read(): ListeningData {
  try {
    return prune(parseListening(window.localStorage.getItem(LISTENING_STORAGE_KEY)))
  } catch {
    return {}
  }
}

export const useListeningStore = defineStore('listening', () => {
  const data = ref<ListeningData>(read())

  function persist(): void {
    try {
      window.localStorage.setItem(LISTENING_STORAGE_KEY, JSON.stringify(data.value))
    } catch {
      // Storage can be unavailable; the session still shows what it counted.
    }
  }

  function recordPlay(track: Track, date = new Date()): void {
    data.value = prune(addPlay(data.value, track, date), date)
    persist()
  }

  function recordTime(track: Track, ms: number, date = new Date()): void {
    const next = addTime(data.value, track, ms, date)
    if (next === data.value) return
    data.value = prune(next, date)
    persist()
  }

  function clear(): void {
    data.value = {}
    persist()
  }

  return { data, recordPlay, recordTime, clear }
})
