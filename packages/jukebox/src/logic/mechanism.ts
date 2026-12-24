import { stepSpring, travelLift, type Spring } from './motion.ts'
import { RACK_CAPACITY, slotWidth } from './regions.ts'
import { SWAP_SECONDS, swapPose } from './swap.ts'
import { restPose, type WindowLayout } from './window.ts'

export interface Song {
  id: string
  colours: readonly [string, string]
}

export interface MechanismInput {
  layout: WindowLayout
  queue: readonly Song[]
  current: Song | null
  isPlaying: boolean
  reducedMotion: boolean
}

export interface RecordPose {
  colours: readonly [string, string]
  x: number
  y: number
  z: number
  /** Turn about the upright axis. 0 faces the room. */
  turn: number
  /** Turn about the record's own axis. */
  spin: number
}

interface Body {
  pose: RecordPose
  x: Spring
  turn: Spring
  lift: Spring
}

interface Swap {
  old: string | null
  next: string | null
  /** The slot the next record waits in until the carriage collects it. */
  slot: number
  elapsed: number
  collected: boolean
  /** Set when a change was interrupted with the outgoing record already in the arm. */
  heldFrom: { x: number; turn: number } | null
}

export const RACK_Z = -1.35
export const TABLE_Z = -0.75
const TURN_SPEED = (45 / 60) * 2 * Math.PI
const CARRIAGE_STIFFNESS = 500
/** After a gap this long the tab was hidden: go straight to the end state. */
const CATCH_UP_SECONDS = 1
const REST = 1e-3

const still = (position: number): Spring => ({ position, velocity: 0 })
const isAtRest = ({ position, velocity }: Spring, target: number) =>
  Math.abs(position - target) < REST && Math.abs(velocity) < REST * 10
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/**
 * The moving parts of the jukebox, with no drawing in it. Feed it the state of
 * the space with `update`, move time on with `step`, and read `records` and
 * `carriageX`. It always heads for the latest state and keeps no backlog.
 */
export class Mechanism {
  readonly records = new Map<string, RecordPose>()
  carriageX = 0
  grip = 0
  /** How far the turntable itself has turned. */
  platterSpin = 0
  /** True while a record is on the turntable and no change is under way. */
  isSeated = false

  #input: MechanismInput | null = null
  #bodies = new Map<string, Body>()
  #leaving = new Set<string>()
  #seated: string | null = null
  #swap: Swap | null = null
  #carriage = still(0)
  #speed = 0

  update(input: MechanismInput): void {
    const previous = this.#input
    this.#input = input
    const isFirst = previous === null
    if (isFirst || !sameLayout(previous.layout, input.layout)) this.#carriage = still(input.layout.turntableX)

    if (isFirst || input.reducedMotion) {
      this.#swap = null
      this.#seated = input.current?.id ?? null
      if (input.current) this.#body(input.current, input.layout.turntableX, 0)
    } else if (previous.current?.id !== input.current?.id) {
      this.#beginSwap(input, previous)
    }

    const order = this.#order()
    for (const [index, song] of order.entries()) {
      const isNew = !this.#bodies.has(song.id)
      const rest = restPose(index, input.layout)
      const body = this.#body(song, rest.x, rest.turn)
      if (isNew && !isFirst) body.lift.position = input.layout.radius * 2.6
      this.#leaving.delete(song.id)
    }
    const kept = new Set([...order.map((song) => song.id), this.#seated, this.#swap?.old, this.#swap?.next])
    for (const id of this.#bodies.keys()) if (!kept.has(id)) this.#leaving.add(id)

    const wasResized = previous !== null && !sameLayout(previous.layout, input.layout)
    if (isFirst || input.reducedMotion || wasResized) this.#settle()
    else this.#publish()
  }

  /** A vote: the record hops and settles. */
  lift(id: string): void {
    const body = this.#bodies.get(id)
    if (body && this.#input && !this.#input.reducedMotion) body.lift.velocity += 11 * this.#input.layout.radius
  }

  /** Moves time on. Returns false once nothing is moving, so drawing can stop. */
  step(dt: number): boolean {
    const input = this.#input
    if (!input) return false
    if (input.reducedMotion || dt > CATCH_UP_SECONDS) {
      this.#settle()
      return !input.reducedMotion && input.isPlaying && this.#seated !== null
    }
    const swapping = this.#stepSwap(dt)
    const turning = this.#stepTurntable(dt, input.isPlaying)
    let moving = swapping || turning

    for (const [index, song] of this.#order().entries()) {
      const body = this.#bodies.get(song.id)
      if (body) moving = this.#stepInRack(body, index, dt) || moving
    }
    for (const id of this.#leaving) {
      const body = this.#bodies.get(id)
      if (!body) continue
      body.lift = stepSpring(body.lift, input.layout.radius * 3, dt)
      if (body.lift.position > input.layout.radius * 2.6) this.#remove(id)
      moving = true
    }
    this.#publish()
    return moving
  }

  get #now(): MechanismInput {
    if (!this.#input) throw new Error('Call update() before anything else')
    return this.#input
  }

  /** Songs in the rack, including the one the carriage is on its way to collect. */
  #order(): Song[] {
    const { queue = [], current = null } = this.#input ?? {}
    const order = queue.slice(0, RACK_CAPACITY)
    if (this.#swap?.next && !this.#swap.collected && current) order.splice(this.#swap.slot, 0, current)
    return order.slice(0, RACK_CAPACITY)
  }

  #body(song: Song, x: number, turn: number): Body {
    const existing = this.#bodies.get(song.id)
    if (existing) {
      existing.pose.colours = song.colours
      return existing
    }
    const body: Body = {
      pose: { colours: song.colours, x, y: 0, z: RACK_Z, turn, spin: 0 },
      x: still(x),
      turn: still(turn),
      lift: still(0),
    }
    this.#bodies.set(song.id, body)
    return body
  }

  #remove(id: string): void {
    this.#bodies.delete(id)
    this.#leaving.delete(id)
    if (this.#seated === id) this.#seated = null
  }

  #beginSwap(input: MechanismInput, previous: MechanismInput): void {
    const interrupted = this.#swap
    const nextId = input.current?.id ?? null
    const found = previous.queue.findIndex((song) => song.id === nextId)
    const slot = found >= 0 && found < RACK_CAPACITY ? found : Math.min(input.queue.length, RACK_CAPACITY - 1)
    // The old record is still on its way out, so only what happens next has changed.
    if (interrupted?.old && this.#bodies.has(interrupted.old)) {
      this.#swap = { ...interrupted, next: nextId, slot }
      return
    }
    const oldId = interrupted ? (interrupted.collected ? interrupted.next : interrupted.old) : this.#seated
    const old = oldId !== null && this.#bodies.has(oldId) ? oldId : null
    this.#seated = null
    this.#swap = {
      old,
      next: nextId,
      slot,
      elapsed: 0,
      collected: false,
      heldFrom: interrupted?.collected ? restPose(interrupted.slot, input.layout) : null,
    }
  }

  #stepSwap(dt: number): boolean {
    const { layout } = this.#now
    const swap = this.#swap
    let target = layout.turntableX
    if (swap) {
      swap.elapsed += dt
      const pose = swapPose(swap.elapsed, swap.old !== null)
      const time = swap.old === null ? swap.elapsed + 1.2 : swap.elapsed
      const slotX = restPose(swap.slot, layout).x
      const side = pose.carriage < 0 ? layout.trayX : slotX
      // With nothing to fetch, the carriage only makes the trip to the tray.
      target = !swap.next && pose.carriage > 0 ? layout.turntableX : layout.turntableX + (side - layout.turntableX) * Math.abs(pose.carriage)
      this.grip = swap.next || time < 1.2 ? pose.grip : 0
      this.#carriage = stepSpring(this.#carriage, target, dt, CARRIAGE_STIFFNESS)

      const old = swap.old ? this.#bodies.get(swap.old) : undefined
      if (old && swap.old) {
        if (time >= 1.05) this.#remove(swap.old)
        else if (swap.heldFrom && this.#carriage.position > layout.turntableX) this.#carry(old, swap.heldFrom.x, swap.heldFrom.turn)
        else if (swap.heldFrom || time >= 0.3) this.#carry(old, layout.trayX, -0.5)
      }
      const next = swap.next ? this.#bodies.get(swap.next) : undefined
      if (next && swap.next && time >= 2.4) {
        swap.collected = true
        this.#carry(next, slotX, restPose(swap.slot, layout).turn)
      }
      if (time >= SWAP_SECONDS || (!swap.next && time >= 1.2)) {
        this.#seated = swap.next
        this.#swap = null
        this.grip = 0
      }
    } else {
      this.#carriage = stepSpring(this.#carriage, target, dt, CARRIAGE_STIFFNESS)
    }
    return this.#swap !== null || !isAtRest(this.#carriage, target)
  }

  /** Moves a held record with the carriage, turning it on the way between the turntable and `far`. */
  #carry(body: Body, far: number, farTurn: number): void {
    const { layout } = this.#now
    const share = clamp01((this.#carriage.position - layout.turntableX) / (far - layout.turntableX))
    body.x = still(this.#carriage.position)
    body.turn = still(farTurn * share)
    body.lift = still(Math.sin(share * Math.PI) * layout.radius * 0.28)
    body.pose.z = TABLE_Z + (RACK_Z - TABLE_Z) * share
  }

  #stepTurntable(dt: number, isPlaying: boolean): boolean {
    const { layout } = this.#now
    const body = this.#seated ? this.#bodies.get(this.#seated) : undefined
    const target = isPlaying && body ? TURN_SPEED : 0
    this.#speed += (target - this.#speed) * (1 - Math.exp(-dt * 4))
    if (target === 0 && this.#speed < REST) this.#speed = 0
    this.platterSpin += this.#speed * dt
    if (body) {
      body.x = stepSpring(body.x, layout.turntableX, dt)
      body.turn = stepSpring(body.turn, 0, dt)
      body.lift = stepSpring(body.lift, 0, dt)
      body.pose.z = TABLE_Z
      body.pose.spin += this.#speed * dt
    }
    return this.#speed > 0
  }

  #stepInRack(body: Body, index: number, dt: number): boolean {
    const rest = restPose(index, this.#now.layout)
    body.x = stepSpring(body.x, rest.x, dt)
    body.turn = stepSpring(body.turn, rest.turn, dt)
    body.lift = stepSpring(body.lift, 0, dt)
    if (!isAtRest(body.x, rest.x) || !isAtRest(body.turn, rest.turn) || !isAtRest(body.lift, 0)) return true
    body.x = still(rest.x)
    body.turn = still(rest.turn)
    body.lift = still(0)
    return false
  }

  /** Puts every part where it belongs, at once. */
  #settle(): void {
    const { layout, current } = this.#now
    this.#swap = null
    this.#seated = current?.id ?? null
    this.#carriage = still(layout.turntableX)
    this.grip = 0
    this.#speed = 0
    const order = this.#order()
    const kept = new Set([...order.map((song) => song.id), this.#seated])
    for (const id of [...this.#bodies.keys()]) if (!kept.has(id)) this.#remove(id)
    for (const [index, song] of order.entries()) {
      const rest = restPose(index, layout)
      Object.assign(this.#body(song, rest.x, rest.turn), { x: still(rest.x), turn: still(rest.turn), lift: still(0) })
    }
    if (current) {
      const body = this.#body(current, layout.turntableX, 0)
      Object.assign(body, { x: still(layout.turntableX), turn: still(0), lift: still(0) })
      body.pose.z = TABLE_Z
    }
    this.#publish()
  }

  #publish(): void {
    const { layout } = this.#now
    const slot = slotWidth(layout.slots)
    const travel = new Map(this.#order().map((song, index) => [song.id, restPose(index, layout).x]))
    this.carriageX = this.#carriage.position
    this.isSeated = this.#seated !== null
    for (const id of this.records.keys()) if (!this.#bodies.has(id)) this.records.delete(id)
    for (const [id, body] of this.#bodies) {
      const target = travel.get(id)
      const hop = target === undefined ? 0 : travelLift(target - body.x.position, slot) * layout.radius * 0.7
      body.pose.x = body.x.position
      body.pose.y = layout.slots.cy + body.lift.position + hop
      body.pose.turn = body.turn.position
      if (target !== undefined) body.pose.z = RACK_Z + hop * 0.9
      this.records.set(id, body.pose)
    }
  }
}

function sameLayout(a: WindowLayout, b: WindowLayout): boolean {
  return a.radius === b.radius && a.turntableX === b.turntableX && a.slots.width === b.slots.width && a.slots.cy === b.slots.cy
}
