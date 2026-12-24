import { expect, test } from 'vitest'
import { addOrVote, sortQueue, toggleVote } from './queue.ts'
import type { Entry } from './types.ts'

const entry = (overrides: Partial<Entry> = {}): Entry => ({
  id: 'e',
  videoId: `v-${overrides.id ?? 'e'}`,
  title: 'Title',
  channel: 'Channel',
  thumbnailUrl: '',
  durationSeconds: 200,
  colours: ['#111111', '#222222'],
  addedBy: null,
  addedAt: 0,
  finishedAt: null,
  status: 'waiting',
  voterIds: [],
  ...overrides,
})

test('orders by votes, then earliest added, and leaves out songs that are not waiting', () => {
  const queue = sortQueue([
    entry({ id: 'late', addedAt: 3, voterIds: ['a'] }),
    entry({ id: 'none', addedAt: 1 }),
    entry({ id: 'early', addedAt: 2, voterIds: ['b'] }),
    entry({ id: 'now', status: 'playing' }),
  ])
  expect(queue.map((e) => e.id)).toEqual(['early', 'late', 'none'])
})

test('songs added in the same millisecond keep a fixed order', () => {
  const pair = [entry({ id: 'b' }), entry({ id: 'a' })]
  expect(sortQueue(pair).map((e) => e.id)).toEqual(['a', 'b'])
  expect(sortQueue([...pair].reverse()).map((e) => e.id)).toEqual(['a', 'b'])
})

test('voting twice removes the vote', () => {
  const once = toggleVote([entry({ id: 'x' })], 'x', 'm1')
  expect(once[0]!.voterIds).toEqual(['m1'])
  expect(toggleVote(once, 'x', 'm1')[0]!.voterIds).toEqual([])
})

test('only waiting songs can be voted on', () => {
  expect(toggleVote([entry({ id: 'x', status: 'played' })], 'x', 'm1')[0]!.voterIds).toEqual([])
})

test('adding a song that is already waiting votes for it once', () => {
  const start = [entry({ id: 'x', videoId: 'v' })]
  const first = addOrVote(start, entry({ id: 'y', videoId: 'v' }), 'm1')
  expect(first.outcome).toBe('voted')
  expect(first.entries).toHaveLength(1)
  expect(addOrVote(first.entries, entry({ id: 'z', videoId: 'v' }), 'm1').outcome).toBe('already-voted')
})

test('a song that already played can be added again', () => {
  const start = [entry({ id: 'x', videoId: 'v', status: 'played' })]
  expect(addOrVote(start, entry({ id: 'y', videoId: 'v' }), 'm1').outcome).toBe('added')
})
