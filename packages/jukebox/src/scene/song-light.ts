import { Color } from 'three'

const IDLE = ['#ffc46b', '#c8553d'] as const
const BLEND_SECONDS = 2

/** The two colours the machine is lit with. They drift to a new song's colours over about two seconds. */
export class SongLight {
  readonly first = new Color(IDLE[0])
  readonly second = new Color(IDLE[1])
  #targets = [new Color(IDLE[0]), new Color(IDLE[1])] as const

  setSong(colours: readonly [string, string] | null, at = false): void {
    this.#targets[0].set(colours?.[0] ?? IDLE[0])
    this.#targets[1].set(colours?.[1] ?? IDLE[1])
    if (at) this.step(BLEND_SECONDS * 10)
  }

  /** Returns true while the colours are still changing. */
  step(dt: number): boolean {
    const share = 1 - Math.exp((-dt * 4) / BLEND_SECONDS)
    this.first.lerp(this.#targets[0], share)
    this.second.lerp(this.#targets[1], share)
    return difference(this.first, this.#targets[0]) + difference(this.second, this.#targets[1]) > 0.01
  }
}

const difference = (a: Color, b: Color) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b)
