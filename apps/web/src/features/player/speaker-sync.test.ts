import { PLAYER_MISSING_CODE, type PlaybackClock } from '@musicspace/contracts'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Player } from './player.ts'
import { SpeakerSync, type SyncInput } from './speaker-sync.ts'

let now = 0
let position = 0
const player = { load: vi.fn(), play: vi.fn(), pause: vi.fn(), seek: vi.fn(), position: () => position, destroy: vi.fn() } satisfies Player
const out = { report: vi.fn(), ended: vi.fn(), failed: vi.fn(), note: vi.fn(), resume: vi.fn() }
let sync: SpeakerSync

beforeEach(() => {
  now = 0
  position = 0
  vi.clearAllMocks()
  sync = new SpeakerSync(player, out, () => now)
})

const song = (entryId: string) => ({ entryId, videoId: `video-${entryId}`, durationSeconds: 200 })
const input = (clock: Partial<PlaybackClock> = {}, rest: Partial<SyncInput> = {}): SyncInput => ({
  clock: { entryId: 'a', state: 'playing', positionSeconds: 0, isStalled: false, lead: null, isFullyRemote: false, trouble: null, ...clock },
  clockAt: now,
  song: clock.entryId === null ? null : song(clock.entryId ?? 'a'),
  isLead: true,
  isVisible: true,
  canResume: true,
  ...rest,
})

test('starts the song from where the space is, once', () => {
  sync.update(input({ positionSeconds: 42 }))
  sync.update(input({ positionSeconds: 44 }))
  expect(player.load).toHaveBeenCalledExactlyOnceWith(song('a'), 42)
})

test('votes and other updates never restart the song', () => {
  sync.update(input())
  sync.handleState('playing')
  for (let i = 1; i < 10; i++) sync.update(input({ positionSeconds: i }))
  expect(player.load).toHaveBeenCalledTimes(1)
  expect(player.seek).not.toHaveBeenCalled()
})

test('does not start a song while the player cannot be seen', () => {
  sync.update(input({}, { isVisible: false }))
  expect(player.load).not.toHaveBeenCalled()
  sync.update(input())
  expect(player.load).toHaveBeenCalledTimes(1)
})

test('the lead reports where it is, and says when an advert holds it up', () => {
  sync.update(input())
  sync.handleState('playing')
  position = 2
  sync.tick()
  expect(out.report).toHaveBeenLastCalledWith({ entryId: 'a', state: 'playing', positionSeconds: 2 })
  sync.tick()
  expect(out.report).toHaveBeenLastCalledWith({ entryId: 'a', state: 'stalled', positionSeconds: 2 })
})

test('a follower that is over a second out jumps into place, and is then left to settle', () => {
  sync.update(input({}, { isLead: false }))
  sync.handleState('playing')
  now = 10_000
  position = 9.2
  sync.update(input({ positionSeconds: 10 }, { isLead: false }))
  expect(player.seek).not.toHaveBeenCalled()

  position = 7
  sync.update(input({ positionSeconds: 10 }, { isLead: false }))
  expect(player.seek).toHaveBeenCalledExactlyOnceWith(10)
  now = 11_000
  sync.tick()
  expect(player.seek).toHaveBeenCalledTimes(1)
  expect(out.report).not.toHaveBeenCalled()
})

test('a follower waits while the lead is held up, and carries on after', () => {
  sync.update(input({}, { isLead: false }))
  sync.handleState('playing')
  sync.update(input({ isStalled: true }, { isLead: false }))
  expect(player.pause).toHaveBeenCalledTimes(1)
  sync.handleState('paused')
  sync.update(input({ isStalled: false }, { isLead: false }))
  expect(player.play).toHaveBeenCalledTimes(1)
})

test('pausing in the video itself is respected until someone presses play there', () => {
  sync.update(input())
  sync.handleState('playing')
  sync.handleState('paused')
  sync.update(input({ isStalled: true }))
  expect(player.play).not.toHaveBeenCalled()
  sync.tick()
  expect(out.report).toHaveBeenLastCalledWith(expect.objectContaining({ state: 'paused' }))
})

test('the host pausing and resuming works from any device', () => {
  sync.update(input())
  sync.handleState('playing')
  sync.update(input({ state: 'paused' }))
  expect(player.pause).toHaveBeenCalledTimes(1)
  sync.handleState('paused')
  sync.update(input())
  expect(player.play).toHaveBeenCalledTimes(1)
})

test('the lead keeps saying a song has ended until the space moves on', () => {
  sync.update(input())
  sync.handleState('playing')
  position = 200
  sync.handleState('ended')
  sync.tick()
  expect(out.ended.mock.calls).toEqual([['a'], ['a']])
  expect(out.report).toHaveBeenLastCalledWith({ entryId: 'a', state: 'playing', positionSeconds: 200 })
  sync.update(input({ entryId: 'b' }))
  sync.tick()
  expect(out.ended).toHaveBeenCalledTimes(2)
  expect(player.load).toHaveBeenLastCalledWith(song('b'), 0)
})

test('a follower that finishes early, or cannot play the video, does not move the queue', () => {
  sync.update(input({}, { isLead: false }))
  sync.handleState('playing')
  sync.handleState('ended')
  sync.tick()
  sync.handleError(150)
  expect(out.ended).not.toHaveBeenCalled()
  expect(out.failed).not.toHaveBeenCalled()
  expect(out.note).toHaveBeenLastCalledWith('cannot-play')
})

test('the lead passes on errors, and a failed follower never stops the room', () => {
  sync.update(input({ positionSeconds: 5 }))
  sync.handleError(150)
  expect(out.failed).toHaveBeenCalledExactlyOnceWith('a', 150)
  sync.handleUnavailable()
  expect(out.failed).toHaveBeenLastCalledWith('a', PLAYER_MISSING_CODE)
  sync.update(input({}, { isLead: false }))
  sync.handleUnavailable()
  expect(out.failed).toHaveBeenCalledTimes(2)
  expect(out.note).toHaveBeenLastCalledWith('no-player')
})

test('a song paused while still loading is loaded again at the right place', () => {
  sync.update(input({ positionSeconds: 10 }))
  sync.update(input({ state: 'paused', positionSeconds: 11 }))
  sync.update(input({ positionSeconds: 11 }))
  expect(player.load).toHaveBeenLastCalledWith(song('a'), 11)
  expect(player.load).toHaveBeenCalledTimes(2)
})

test('stops when the song is cleared', () => {
  sync.update(input())
  sync.handleState('playing')
  sync.update(input({ entryId: null, state: 'idle' }))
  expect(player.pause).toHaveBeenCalled()
})

test('its own pause, arriving late, is not taken for someone pressing pause', () => {
  sync.update(input())
  sync.handleState('playing')
  // The connection blips: for a moment nobody leads, then this device does again.
  sync.update(input({ isStalled: true }, { isLead: false }))
  expect(player.pause).toHaveBeenCalledTimes(1)
  sync.update(input())
  now = 100
  sync.handleState('paused')
  expect(player.play).toHaveBeenCalledTimes(1)
  sync.handleState('playing')
  position = 4
  sync.tick()
  expect(out.report).toHaveBeenLastCalledWith(expect.objectContaining({ state: 'playing' }))
})

test('after pausing in the video, the host can also start it again from any device', () => {
  sync.update(input())
  sync.handleState('playing')
  sync.handleState('paused')
  sync.update(input({ state: 'paused' }))
  sync.update(input())
  expect(player.play).toHaveBeenCalledTimes(1)
})

test('pressing play in the video while the space is paused resumes the space for a host', () => {
  sync.update(input())
  sync.handleState('playing')
  sync.update(input({ state: 'paused' }))
  sync.handleState('paused')
  now = 10_000
  sync.handleState('playing')
  expect(out.resume).toHaveBeenCalledTimes(1)
})

test('and for anyone else the video goes back to waiting', () => {
  sync.update(input({ state: 'playing' }, { isLead: false, canResume: false }))
  sync.handleState('playing')
  sync.update(input({ state: 'paused' }, { isLead: false, canResume: false }))
  sync.handleState('paused')
  now = 10_000
  sync.handleState('playing')
  expect(out.resume).not.toHaveBeenCalled()
  expect(player.pause).toHaveBeenCalledTimes(2)
})

test('a song that starts just after it was paused is paused again, and does not resume the space', () => {
  sync.update(input())
  sync.update(input({ state: 'paused' }))
  now = 300
  sync.handleState('playing')
  expect(out.resume).not.toHaveBeenCalled()
  expect(player.pause).toHaveBeenCalledTimes(2)
})

test('back after a short drop, the lead keeps its own place and says so at once', () => {
  sync.update(input())
  sync.handleState('playing')
  now = 10_000
  position = 8.5
  out.report.mockClear()
  sync.rejoin(input({ positionSeconds: 10 }))
  expect(player.seek).not.toHaveBeenCalled()
  expect(player.pause).not.toHaveBeenCalled()
  expect(out.report).toHaveBeenCalledExactlyOnceWith({ entryId: 'a', state: 'playing', positionSeconds: 8.5 })

  // The room is waiting to hear from it, so its own word counts however far out it is.
  position = 30
  sync.rejoin(input({ positionSeconds: 10, isStalled: true }))
  expect(player.seek).not.toHaveBeenCalled()
  expect(out.report).toHaveBeenLastCalledWith({ entryId: 'a', state: 'playing', positionSeconds: 30 })
})

test('back after someone else has moved the song along, the lead goes to where the room is', () => {
  sync.update(input())
  sync.handleState('playing')
  now = 10_000
  position = 10
  out.report.mockClear()
  sync.rejoin(input({ positionSeconds: 60 }))
  expect(player.seek).toHaveBeenCalledExactlyOnceWith(60)
  expect(out.report).not.toHaveBeenCalled()
})

test('a song that ended while the connection was away is reported as ended', () => {
  sync.update(input())
  sync.handleState('playing')
  position = 200
  sync.handleState('ended')
  out.ended.mockClear()
  sync.rejoin(input({ positionSeconds: 190 }))
  expect(out.ended).toHaveBeenCalledExactlyOnceWith('a')
})
