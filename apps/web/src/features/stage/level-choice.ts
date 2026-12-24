'use client'

import { useSyncExternalStore } from 'react'
import type { LevelChoice } from './JukeboxView.tsx'

const KEY = 'musicspace.level'
const CHOICES: readonly LevelChoice[] = ['auto', 'light', 'flat']
const listeners = new Set<() => void>()

const read = (): LevelChoice => {
  try {
    return CHOICES.find((choice) => choice === localStorage.getItem(KEY)) ?? 'auto'
  } catch {
    return 'auto'
  }
}

/** How much the jukebox draws on this device. Remembered between visits. */
export function useLevelChoice(): [LevelChoice, (choice: LevelChoice) => void] {
  const choice = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read,
    () => 'auto' as const,
  )
  const choose = (next: LevelChoice) => {
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // Storage is off. The choice can't be kept.
    }
    listeners.forEach((listener) => listener())
  }
  return [choice, choose]
}
