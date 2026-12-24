import { beforeEach, describe, expect, test } from 'vitest'
import { Mechanism, type MechanismInput, type Song } from './mechanism.ts'
import { layoutWindow, restPose } from './window.ts'

const layout = layoutWindow({ cx: 0, cy: 0, width: 13, height: 2.7 })
const song = (id: string): Song => ({ id, colours: ['#aa0000', '#00aa00'] })
const songs = (...ids: string[]) => ids.map(song)

let mechanism: Mechanism
let input: MechanismInput
const change = (next: Partial<MechanismInput>) => mechanism.update((input = { ...input, ...next }))
const run = (seconds: number, fps = 60) => {
  for (let i = 0; i < Math.round(seconds * fps); i++) mechanism.step(1 / fps)
}
const xOf = (id: string) => mechanism.records.get(id)?.x
const inSlot = (id: string, index: number) => expect(xOf(id)).toBeCloseTo(restPose(index, layout).x, 1)

beforeEach(() => {
  mechanism = new Mechanism()
  change({ layout, queue: songs('a', 'b', 'c', 'd'), current: song('now'), isPlaying: true, reducedMotion: false })
})

test('opens with everything already in place', () => {
  inSlot('a', 0)
  inSlot('d', 3)
  expect(xOf('now')).toBeCloseTo(layout.turntableX, 5)
  expect(mechanism.records.get('a')?.y).toBeCloseTo(0, 5)
})

test('never holds more than 24 waiting records', () => {
  change({ queue: Array.from({ length: 30 }, (_, i) => song(`s${i}`)) })
  run(2)
  expect(mechanism.records.size).toBe(25)
})

describe('order', () => {
  test('a record moving up rises over its neighbours and ends in its slot', () => {
    change({ queue: songs('c', 'a', 'b', 'd') })
    let highest = 0
    for (let i = 0; i < 90; i++) {
      mechanism.step(1 / 60)
      highest = Math.max(highest, mechanism.records.get('c')?.y ?? 0)
    }
    expect(highest).toBeGreaterThan(layout.radius * 0.3)
    inSlot('c', 0)
    expect(mechanism.records.get('c')?.y).toBeCloseTo(0, 1)
  })

  test('after 50 changes in a second every record is in its last slot within 1.5 seconds', () => {
    const order = ['a', 'b', 'c', 'd']
    for (let i = 0; i < 50; i++) {
      order.push(order.shift()!)
      change({ queue: songs(...order) })
      mechanism.step(1 / 50)
    }
    run(1.5)
    order.forEach(inSlot)
  })

  test('an hour with the tab hidden leaves every record in place', () => {
    change({ queue: songs('d', 'c', 'b', 'a') })
    mechanism.step(3600)
    ;['d', 'c', 'b', 'a'].forEach(inSlot)
  })

  test('a new record drops in from above', () => {
    change({ queue: songs('a', 'b', 'c', 'd', 'e') })
    mechanism.step(1 / 60)
    expect(mechanism.records.get('e')!.y).toBeGreaterThan(layout.radius)
    run(1.5)
    inSlot('e', 4)
    expect(mechanism.records.get('e')!.y).toBeCloseTo(0, 1)
  })

  test('a removed record leaves the rack', () => {
    change({ queue: songs('a', 'c', 'd') })
    run(1.5)
    expect(mechanism.records.has('b')).toBe(false)
  })

  test('a vote lifts that record only, then it settles', () => {
    mechanism.lift('b')
    run(0.1)
    expect(mechanism.records.get('b')!.y).toBeGreaterThan(0.1)
    expect(mechanism.records.get('a')!.y).toBeCloseTo(0, 5)
    run(1.5)
    expect(mechanism.records.get('b')!.y).toBeCloseTo(0, 2)
  })
})

describe('changing song', () => {
  test('the old record goes, the new one arrives, and the rack closes up', () => {
    change({ queue: songs('b', 'c', 'd'), current: song('a') })
    run(0.6)
    expect(xOf('now')).toBeLessThan(layout.turntableX)
    inSlot('a', 0)
    run(3.6)
    expect(mechanism.records.has('now')).toBe(false)
    expect(xOf('a')).toBeCloseTo(layout.turntableX, 1)
    expect(mechanism.records.get('a')?.turn).toBeCloseTo(0, 1)
    inSlot('b', 0)
  })

  test('play now takes the record from its own slot', () => {
    change({ queue: songs('a', 'b', 'd'), current: song('c') })
    run(2.2)
    inSlot('c', 2)
    expect(mechanism.carriageX).toBeCloseTo(restPose(2, layout).x, 1)
  })

  test.each([0.2, 0.7, 1.5, 2.8, 3.4])('skipping again after %f s ends with only the newest song', (pause) => {
    change({ queue: songs('b', 'c', 'd'), current: song('a') })
    run(pause)
    change({ queue: songs('c', 'd'), current: song('b') })
    run(6)
    expect([...mechanism.records.keys()].sort()).toEqual(['b', 'c', 'd'])
    expect(xOf('b')).toBeCloseTo(layout.turntableX, 1)
    inSlot('c', 0)
  })

  test('nothing jumps between frames, even when a change is interrupted', () => {
    change({ queue: songs('b', 'c', 'd'), current: song('a') })
    let previous = new Map<string, number>()
    for (let i = 0; i < 480; i++) {
      if (i === 170) change({ queue: songs('c', 'd'), current: song('b') })
      mechanism.step(1 / 60)
      for (const [id, { x }] of mechanism.records) {
        const before = previous.get(id)
        if (before !== undefined) expect(Math.abs(x - before)).toBeLessThan(0.7)
      }
      previous = new Map([...mechanism.records].map(([id, { x }]) => [id, x]))
    }
  })

  test('the last song leaves an empty turntable', () => {
    change({ queue: [], current: null })
    run(4)
    expect(mechanism.records.size).toBe(0)
  })

  test('a song that was never in the rack still arrives', () => {
    change({ queue: [], current: null })
    run(4)
    change({ current: song('fresh') })
    run(4)
    expect(xOf('fresh')).toBeCloseTo(layout.turntableX, 1)
  })
})

describe('turning', () => {
  test('the turntable turns only while playing', () => {
    run(1)
    const spin = mechanism.records.get('now')!.spin
    expect(spin).toBeGreaterThan(2)
    change({ isPlaying: false })
    run(3)
    const stopped = mechanism.records.get('now')!.spin
    run(1)
    expect(mechanism.records.get('now')!.spin).toBeCloseTo(stopped, 3)
  })

  test('it reports when nothing is moving, so drawing can stop', () => {
    change({ isPlaying: false })
    run(4)
    expect(mechanism.step(1 / 60)).toBe(false)
    mechanism.lift('a')
    expect(mechanism.step(1 / 60)).toBe(true)
  })
})

test('with reduced motion everything is in place on the next frame and nothing spins', () => {
  change({ reducedMotion: true })
  const { carriageX } = mechanism
  change({ queue: songs('d', 'b'), current: song('a') })
  mechanism.step(1 / 60)
  inSlot('d', 0)
  inSlot('b', 1)
  expect(xOf('a')).toBeCloseTo(layout.turntableX, 5)
  expect(mechanism.records.has('now')).toBe(false)
  expect(mechanism.records.get('a')!.spin).toBe(0)
  expect(mechanism.carriageX).toBe(carriageX)
})

test('after a hidden hour with music on, the turntable still turns', () => {
  const machine = new Mechanism()
  machine.update({ layout: layoutWindow({ cx: 0, cy: 0, width: 12, height: 2.7 }), queue: [], current: { id: 'a', colours: ['#000000', '#ffffff'] }, isPlaying: true, reducedMotion: false })
  expect(machine.step(3600)).toBe(true)
  const before = machine.platterSpin
  for (let i = 0; i < 60; i++) machine.step(1 / 60)
  expect(machine.platterSpin).toBeGreaterThan(before)
})
