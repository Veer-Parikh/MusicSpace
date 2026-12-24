import type { Entry, SpacePatch, SpaceSnapshot } from '@musicspace/contracts'
import { beforeEach, expect, test, vi } from 'vitest'
import { RequestError } from '@/lib/request.ts'
import type { SpaceApi } from './space-api.ts'
import { SpaceSession, type LiveSocket } from './space-session.ts'

const entry = (id: string, voterIds: string[] = [], addedAt = 1): Entry => ({
  id,
  videoId: id,
  title: id,
  channel: '',
  thumbnailUrl: '',
  durationSeconds: 100,
  colours: ['#000000', '#ffffff'],
  addedBy: null,
  addedAt,
  status: 'waiting',
  voterIds,
})
const snapshot = (revision: number, entries: Entry[]): SpaceSnapshot => ({
  revision,
  viewerId: 'me',
  isHost: false,
  space: { code: 'ABCDEF', name: 'Test', entries, currentEntryId: null, playback: 'idle', members: [] },
  clock: { entryId: null, state: 'idle', positionSeconds: 0, isStalled: false, lead: null, isFullyRemote: true, trouble: null },
})

/** Stands in for the socket. `answers` holds the replies still to come for `space:open`. */
class FakeSocket {
  connected = false
  handlers = new Map<string, (...args: never[]) => void>()
  answers: ((snapshot: SpaceSnapshot) => void)[] = []
  sent: unknown[][] = []
  on(event: string, handler: (...args: never[]) => void) {
    this.handlers.set(event, handler)
    return this
  }
  fire(event: string, ...args: unknown[]) {
    this.handlers.get(event)?.(...(args as never[]))
  }
  connect() {
    this.connected = true
    this.fire('connect')
    return this
  }
  disconnect() {
    this.connected = false
    this.fire('disconnect')
    return this
  }
  timeout() {
    return this
  }
  emit(...args: unknown[]) {
    this.sent.push(args)
  }
  emitWithAck(event: string, ...args: unknown[]) {
    this.sent.push([event, ...args])
    if (event !== 'space:open') return Promise.resolve({ ok: true, value: {} })
    return new Promise((resolve) => this.answers.push((value) => resolve({ ok: true, value })))
  }
  async answer(value: SpaceSnapshot) {
    this.answers.shift()?.(value)
    await Promise.resolve()
    await Promise.resolve()
  }
}

let socket: FakeSocket
let session: SpaceSession
const setVote = vi.fn<SpaceApi['setVote']>()
const live = () => session.store.getState().live!
const patch = (revision: number, change: Partial<SpacePatch>) => socket.fire('space:patch', { revision, ...change })

beforeEach(() => {
  setVote.mockReset().mockResolvedValue(undefined)
  socket = new FakeSocket()
  session = new SpaceSession('ABCDEF', socket as unknown as LiveSocket, { setVote } as unknown as SpaceApi)
  session.connect()
})

test('follows changes, and asks for everything again after missing one', async () => {
  await socket.answer(snapshot(1, [entry('a')]))
  patch(2, { entries: [entry('b')] })
  expect(live().queue.map((e) => e.id)).toEqual(['a', 'b'])

  patch(4, { removedEntryIds: ['a'] })
  expect(socket.answers).toHaveLength(1)
  await socket.answer(snapshot(4, [entry('b')]))
  expect(live().queue.map((e) => e.id)).toEqual(['b'])
})

test('a change that arrives while the space is opening is not lost', async () => {
  patch(6, { name: 'Renamed' })
  await socket.answer(snapshot(5, []))
  expect(live().space.name).toBe('Renamed')
})

test('a vote shows at once, moves the song, and pulses once', async () => {
  await socket.answer(snapshot(1, [entry('a', [], 1), entry('b', [], 2)]))
  session.vote('b')
  expect(live().queue.map((e) => e.id)).toEqual(['b', 'a'])
  expect(live().lastVote).toMatchObject({ entryId: 'b', memberId: 'me', count: 1 })
  await vi.waitFor(() => expect(setVote).toHaveBeenCalledWith('b', true))
  patch(2, { entries: [entry('b', ['me'], 2)] })
  expect(live().queue[0]?.voterIds).toEqual(['me'])
  expect(live().lastVote?.count).toBe(1)
})

test('a refused vote is undone, with the reason', async () => {
  setVote.mockRejectedValue(new RequestError('song-not-waiting', 'That song is no longer waiting.'))
  await socket.answer(snapshot(1, [entry('a')]))
  session.vote('a')
  expect(live().queue[0]?.voterIds).toEqual(['me'])
  await vi.waitFor(() => expect(live().queue[0]?.voterIds).toEqual([]))
  expect(session.store.getState().message?.text).toBe('That song is no longer waiting.')
})

test('quick taps are sent in order and end on the last one', async () => {
  const answers: (() => void)[] = []
  setVote.mockImplementation(() => new Promise((resolve) => answers.push(() => resolve(undefined))))
  await socket.answer(snapshot(1, [entry('a')]))
  session.vote('a')
  session.vote('a')
  expect(live().queue[0]?.voterIds).toEqual([])
  expect(setVote.mock.calls).toEqual([['a', true]])
  answers.shift()!()
  await vi.waitFor(() => expect(setVote.mock.calls).toEqual([['a', true], ['a', false]]))
})

test("someone else's vote pulses their lamp", async () => {
  await socket.answer(snapshot(1, [entry('a')]))
  patch(2, { entries: [entry('a', ['them'])] })
  expect(live().lastVote).toMatchObject({ entryId: 'a', memberId: 'them' })
})

test('after a dropped connection the speaker starts again by itself', async () => {
  await socket.answer(snapshot(1, []))
  await session.startSpeaker('room')
  socket.disconnect()
  expect(session.store.getState().isConnected).toBe(false)
  session.report({ entryId: 'a', state: 'playing', positionSeconds: 3 })
  socket.sent = []
  socket.connect()
  await socket.answer(snapshot(3, []))
  await vi.waitFor(() => expect(socket.sent).toEqual([['space:open', { code: 'ABCDEF' }], ['speaker:start', { kind: 'room' }]]))
})

test('a deleted space closes for good', async () => {
  await socket.answer(snapshot(1, []))
  socket.fire('space:closed', 'deleted')
  expect(session.store.getState().closed).toBe('deleted')
  expect(socket.connected).toBe(false)
})
