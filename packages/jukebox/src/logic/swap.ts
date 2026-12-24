import { smoothstep } from './motion.ts'

export interface SwapPose {
  /** -1 at the played tray, 0 at the turntable, 1 at the slot the new record came from. */
  carriage: number
  /** 0 open, 1 holding. */
  grip: number
  held: 'old' | 'new' | null
  done: boolean
}

export const SWAP_SECONDS = 3.6

const FETCH_STARTS = 1.2
const FINISHED: SwapPose = { carriage: 0, grip: 0, held: null, done: true }

/**
 * Where the carriage is, `elapsed` seconds into a song change.
 * With no old record to put away, it goes straight from rest to the rack.
 */
export function swapPose(elapsed: number, hasOld: boolean): SwapPose {
  const t = hasOld ? elapsed : elapsed + FETCH_STARTS
  if (t >= SWAP_SECONDS) return FINISHED
  if (t < 0.3) return { carriage: 0, grip: t / 0.3, held: null, done: false }
  if (t < 1) return { carriage: -smoothstep(0.3, 1, t), grip: 1, held: 'old', done: false }
  if (t < FETCH_STARTS) return { carriage: -1, grip: 1 - (t - 1) / 0.2, held: null, done: false }
  if (t < 2.1) {
    const start = hasOld ? -1 : 0
    return { carriage: start + (1 - start) * smoothstep(FETCH_STARTS, 2.1, t), grip: 0, held: null, done: false }
  }
  if (t < 2.4) return { carriage: 1, grip: (t - 2.1) / 0.3, held: null, done: false }
  if (t < 3.3) return { carriage: 1 - smoothstep(2.4, 3.3, t), grip: 1, held: 'new', done: false }
  return { carriage: 0, grip: 1 - (t - 3.3) / 0.3, held: null, done: false }
}
