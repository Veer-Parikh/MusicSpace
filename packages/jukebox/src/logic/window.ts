import { slotX, type WorldRect } from './regions.ts'

export interface WindowLayout {
  /** Radius of every record. */
  radius: number
  turntableX: number
  /** Where the carriage drops a record that has finished. Hidden behind the cabinet's edge. */
  trayX: number
  /** The part of the window that holds the 24 slots. */
  slots: WorldRect
}

/** Divides the rack window: turntable on the left, waiting records on the right. */
export function layoutWindow(window: WorldRect): WindowLayout {
  const left = window.cx - window.width / 2
  const right = window.cx + window.width / 2
  const radius = Math.min(window.height * 0.41, window.width * 0.1)
  const slotsLeft = left + radius * 3.7
  const slotsRight = right - radius * 0.45
  return {
    radius,
    turntableX: left + radius * 1.3,
    trayX: left - radius * 1.4,
    slots: { cx: (slotsLeft + slotsRight) / 2, cy: window.cy, width: slotsRight - slotsLeft, height: window.height },
  }
}

/** Lamps sit in a row along the panel, one per person. Matches the CSS pitch on the page. */
export const LAMP_PITCH_PX = 50
export const LAMP_SIZE_PX = 38

export function lampCapacity(panelWidthPx: number): number {
  return Math.max(0, Math.floor(panelWidthPx / LAMP_PITCH_PX))
}

const DEGREES = Math.PI / 180
/** Records stand almost edge-on, turned just enough to show the colour of their labels. */
export const RACK_TURN = -74 * DEGREES
/** The next record stands clear of the others and faces the room. */
export const NEXT_TURN = -38 * DEGREES

export function restPose(index: number, { slots, radius }: WindowLayout): { x: number; turn: number } {
  const x = slotX(index, slots)
  return index === 0 ? { x: x - radius * 0.5, turn: NEXT_TURN } : { x, turn: RACK_TURN }
}
