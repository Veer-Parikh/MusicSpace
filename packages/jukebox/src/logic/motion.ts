export interface Spring {
  position: number
  velocity: number
}

const DEFAULT_STIFFNESS = 120
const MAX_LIFT = 1.1

export function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/**
 * One step of a critically damped spring, using the exact solution rather than
 * small increments. It never overshoots from rest and stays stable for any `dt`,
 * so a tab that was hidden for an hour simply lands on its target.
 */
export function stepSpring(spring: Spring, target: number, dt: number, stiffness = DEFAULT_STIFFNESS): Spring {
  const omega = Math.sqrt(stiffness)
  const offset = spring.position - target
  const drive = spring.velocity + omega * offset
  const decay = Math.exp(-omega * dt)
  return {
    position: target + (offset + drive * dt) * decay,
    velocity: (spring.velocity - omega * drive * dt) * decay,
  }
}

/** How high a record rides while it still has `remaining` units to travel sideways. */
export function travelLift(remaining: number, slot: number): number {
  return MAX_LIFT * smoothstep(0, slot, Math.abs(remaining))
}
