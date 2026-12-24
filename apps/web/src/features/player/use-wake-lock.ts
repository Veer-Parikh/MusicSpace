'use client'

import { useEffect } from 'react'

/** Keeps the screen awake while this is on the page. Browsers that can't do it carry on without. */
export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let isDone = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (isDone) await lock.release()
      } catch {
        // Refused, for example on a low battery.
      }
    }
    void ask()
    // Browsers drop the lock whenever the tab is hidden.
    document.addEventListener('visibilitychange', ask)
    return () => {
      isDone = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release()
    }
  }, [])
}
