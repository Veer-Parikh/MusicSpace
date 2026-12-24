import type { Entry } from '@musicspace/contracts'
import { expect, test } from 'vitest'
import { listPlayed } from './list-played.ts'

const entry = (id: string, status: Entry['status'], finishedAt: number | null) => ({ id, status, finishedAt }) as Entry

test('the song that finished last comes first, whenever it was added', () => {
  const entries = [entry('a', 'played', 30), entry('b', 'waiting', null), entry('c', 'skipped', 10), entry('d', 'unplayable', 20), entry('e', 'playing', null)]
  expect(listPlayed(entries).map(({ id }) => id)).toEqual(['a', 'd', 'c'])
})
