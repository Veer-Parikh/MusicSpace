import { expect, test } from 'vitest'
import { applyPatch } from './patch.ts'
import type { Entry, SpaceSnapshot } from './types.ts'

const entry = (id: string, voterIds: string[] = []): Entry => ({
  id, videoId: id, title: id, channel: '', thumbnailUrl: '', durationSeconds: 1, colours: ['#000000', '#ffffff'],
  addedBy: null, addedAt: 0, finishedAt: null, status: 'waiting', voterIds,
})
const snapshot: SpaceSnapshot = {
  revision: 4,
  viewerId: 'm1',
  isHost: false,
  space: { code: 'ABC234', name: 'Old', entries: [entry('a'), entry('b')], currentEntryId: 'a', playback: 'playing', members: [] },
  clock: { entryId: 'a', state: 'playing', positionSeconds: 0, isStalled: false, lead: null, isFullyRemote: true, trouble: null },
}

test('adds, replaces and removes by id', () => {
  const next = applyPatch(snapshot, { revision: 5, name: 'New', entries: [entry('b', ['m1']), entry('c')], removedEntryIds: ['a'], currentEntryId: null })
  expect(next?.space.name).toBe('New')
  expect(next?.space.entries.map((e) => [e.id, e.voterIds.length])).toEqual([['b', 1], ['c', 0]])
  expect(next?.space.currentEntryId).toBeNull()
  expect(next?.space.playback).toBe('playing')
})

test('ignores a change it already has', () => {
  expect(applyPatch(snapshot, { revision: 4, name: 'Again' })).toBe(snapshot)
})

test('a missed change asks for the whole space', () => {
  expect(applyPatch(snapshot, { revision: 6, name: 'Later' })).toBeNull()
})
