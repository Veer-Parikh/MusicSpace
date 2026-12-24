import { PLAYER_MISSING_CODE } from '@musicspace/contracts'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createStore } from 'zustand/vanilla'
import type { SpaceSession } from '../session/space-session.ts'
import type { PlayerEvents } from './player.ts'
import { PlayerScreen } from './PlayerScreen.tsx'

const device = vi.hoisted(() => ({
  load: vi.fn(), destroy: vi.fn(), position: () => 65, play: vi.fn(), pause: vi.fn(), seek: vi.fn(),
}))
let callbacks: PlayerEvents
vi.mock('./youtube-player.ts', () => ({
  createYouTubePlayer: (_element: HTMLElement, events: PlayerEvents) => {
    callbacks = events
    return device
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    disconnect() {}
  })
})
afterEach(() => vi.unstubAllGlobals())

function mountSpeaker() {
  const live = {
    isLead: true, isHost: true,
    current: { id: 'one', videoId: 'test', durationSeconds: 120 },
    clock: { entryId: 'one', positionSeconds: 42, state: 'playing', isStalled: true },
    clockAt: performance.now(),
  }
  const store = createStore(() => ({ live, reloads: 0, isConnected: true, isCutOff: false, isVisible: true }))
  const session = { store, setPlayerInView: vi.fn(), playerRemoved: vi.fn(), report: vi.fn(), failed: vi.fn() }
  render(<PlayerScreen session={session as unknown as SpaceSession} onNote={vi.fn()} />)
  return session
}

test('the player carries on through a short drop, whatever the news says meanwhile', () => {
  const { store, report, playerRemoved } = mountSpeaker()
  callbacks.onState('playing')
  const { live } = store.getState()
  act(() => store.setState({ isConnected: false }))
  // Back, but the server doesn't know this speaker yet, so nobody seems to be leading.
  act(() => store.setState({ live: { ...live, isLead: false } }))
  act(() => store.setState({ isConnected: true, live: { ...live, isLead: true } }))
  expect(device.destroy).not.toHaveBeenCalled()
  expect(device.pause).not.toHaveBeenCalled()
  expect(device.load).toHaveBeenCalledOnce()
  expect(playerRemoved).not.toHaveBeenCalled()
  expect(report).toHaveBeenLastCalledWith({ entryId: 'one', state: 'playing', positionSeconds: 65 })
})

test('a lead that is cut off stops, and on return starts from the room clock', () => {
  const { store, playerRemoved } = mountSpeaker()
  callbacks.onState('playing')
  act(() => store.setState({ isConnected: false }))
  act(() => store.setState({ isCutOff: true }))
  expect(device.destroy).toHaveBeenCalledOnce()
  expect(playerRemoved).toHaveBeenCalledOnce()
  const { live } = store.getState()
  act(() => store.setState({ isConnected: true, isCutOff: false, live: { ...live, clock: { ...live.clock, positionSeconds: 48 } } }))
  expect(device.load).toHaveBeenLastCalledWith(expect.objectContaining({ videoId: 'test' }), 48)
})

test('a reload replaces a dead iframe and a player outage pauses the lead without skipping songs', () => {
  const { store, failed } = mountSpeaker()
  act(() => store.setState({ reloads: 1 }))
  expect(device.destroy).toHaveBeenCalledOnce()
  expect(device.load).toHaveBeenCalledTimes(2)
  callbacks.onUnavailable()
  expect(failed).toHaveBeenCalledExactlyOnceWith('one', PLAYER_MISSING_CODE)
})
