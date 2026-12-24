import { expect, test } from 'vitest'
import { chooseLead, couldHaveEnded, positionAt, type Speaker } from './playback.ts'

const speaker = (id: string, overrides: Partial<Speaker> = {}): Speaker => ({ id, memberId: id, isHost: false, kind: 'personal', since: 0, ...overrides })

test('the newest room speaker leads', () => {
  const speakers = [speaker('friend'), speaker('old', { kind: 'room', since: 1 }), speaker('new', { kind: 'room', since: 2 })]
  expect(chooseLead(speakers, true)?.id).toBe('new')
})

test('once a room speaker was used, nobody elsewhere takes over', () => {
  expect(chooseLead([speaker('friend')], false)).toBeNull()
})

test('in a fully remote group the host leads, then whoever has listened longest', () => {
  const speakers = [speaker('second', { since: 2 }), speaker('first', { since: 1 }), speaker('host', { since: 3, isHost: true })]
  expect(chooseLead(speakers, true)?.id).toBe('host')
  expect(chooseLead(speakers.slice(0, 2), true)?.id).toBe('first')
  expect(chooseLead([], true)).toBeNull()
})

test('the position moves on only while playing', () => {
  const known = { positionSeconds: 10, at: 1000, state: 'playing' as const }
  expect(positionAt(known, 3500)).toBe(12.5)
  expect(positionAt({ ...known, state: 'paused' }, 3500)).toBe(10)
  expect(positionAt({ ...known, isStalled: true }, 3500)).toBe(10)
})

test('a song cannot end more than 5 seconds early', () => {
  expect(couldHaveEnded(194, 200)).toBe(false)
  expect(couldHaveEnded(195, 200)).toBe(true)
  expect(couldHaveEnded(0, null)).toBe(true)
})
