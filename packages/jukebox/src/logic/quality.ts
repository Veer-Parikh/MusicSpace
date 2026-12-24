export type SceneLevel = 'full' | 'light'

export interface QualityState {
  level: SceneLevel
  slowSeconds: number
}

const SLOW_FPS = 45
const PATIENCE_SECONDS = 3
/** A longer gap than this means the tab was hidden, not that the device is slow. */
const HIDDEN_GAP_SECONDS = 5

/** Steps down after 3 slow seconds in a row, and never back up. */
export function nextQuality(state: QualityState, fps: number, dt: number): QualityState {
  if (state.level === 'light' || dt > HIDDEN_GAP_SECONDS) return state
  if (fps >= SLOW_FPS) return state.slowSeconds === 0 ? state : { level: 'full', slowSeconds: 0 }
  const slowSeconds = state.slowSeconds + dt
  return slowSeconds >= PATIENCE_SECONDS ? { level: 'light', slowSeconds: 0 } : { level: 'full', slowSeconds }
}
