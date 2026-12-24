import { sortQueue } from '@musicspace/contracts'
import { afterEach, expect, test, vi } from 'vitest'
import { createDemoSpace } from './demo-space.ts'
import { SAMPLES } from './samples.ts'

afterEach(() => vi.useRealTimers())

test('starts with a song playing, 12 waiting and 5 people', () => {
  const state = createDemoSpace({ seed: 1 }).getState()
  expect(state.current?.status).toBe('playing')
  expect(state.queue).toHaveLength(12)
  expect(state.space.members.filter((m) => m.isConnected)).toHaveLength(5)
})

test('one vote is enough to move the second song to the top', () => {
  const store = createDemoSpace({ seed: 1 })
  const second = store.getState().queue[1]!
  store.getState().vote(second.id)
  expect(store.getState().queue[0]!.id).toBe(second.id)
})

test('skipping plays the top of the queue and marks the old song skipped', () => {
  const store = createDemoSpace({ seed: 1 })
  const { queue, current } = store.getState()
  store.getState().skip()
  expect(store.getState().current?.id).toBe(queue[0]!.id)
  expect(store.getState().space.entries.find((e) => e.id === current!.id)?.status).toBe('skipped')
})

test('skipping the last song leaves the space idle', () => {
  const store = createDemoSpace({ seed: 1, queueLength: 0 })
  store.getState().skip()
  expect(store.getState().current).toBeNull()
  expect(store.getState().space.playback).toBe('idle')
})

test('adding to an idle space starts the song', () => {
  const store = createDemoSpace({ seed: 1, queueLength: 0 })
  store.getState().skip()
  store.getState().add(SAMPLES[20]!.id)
  expect(store.getState().current?.title).toBe(SAMPLES[20]!.title)
})

test('play now ends the current song and starts the chosen one', () => {
  const store = createDemoSpace({ seed: 1 })
  const chosen = store.getState().queue[4]!
  store.getState().playNow(chosen.id)
  expect(store.getState().current?.id).toBe(chosen.id)
  expect(store.getState().queue).toHaveLength(11)
})

test('removing a waiting song takes it out of the queue', () => {
  const store = createDemoSpace({ seed: 1 })
  const gone = store.getState().queue[2]!
  store.getState().remove(gone.id)
  expect(store.getState().queue.map((e) => e.id)).not.toContain(gone.id)
})

test('a burst of votes leaves the queue correctly ordered', () => {
  const store = createDemoSpace({ seed: 1 })
  store.getState().burst(50)
  const { queue, space } = store.getState()
  expect(queue).toEqual(sortQueue(space.entries))
})

test('simulated guests stop when asked', () => {
  vi.useFakeTimers()
  const store = createDemoSpace({ seed: 1 })
  const stop = store.getState().startGuests()
  vi.advanceTimersByTime(20_000)
  const seen = store.getState().lastVote?.count ?? 0
  expect(seen).toBeGreaterThan(0)
  stop()
  vi.advanceTimersByTime(60_000)
  expect(store.getState().lastVote?.count).toBe(seen)
})
