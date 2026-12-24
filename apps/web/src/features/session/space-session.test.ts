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
  finishedAt: null,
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
  /** False once the library has stopped trying by itself. */
  active = true
  handlers = new Map<string, (...args: never[]) => void>()
  answers: ((snapshot: SpaceSnapshot) => void)[] = []
  refuse: (code: string) => void = () => undefined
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
    return new Promise((resolve) => {
      this.refuse = (code) => {
        this.answers.shift()
        resolve({ ok: false, error: { code, message: code } })
      }
      this.answers.push((value) => resolve({ ok: true, value }))
    })
  }
  sentOf(event: string) {
    return this.sent.filter(([name]) => name === event).map(([, body]) => body)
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
  await vi.waitFor(() => expect(socket.sent).toEqual([
    ['space:open', { code: 'ABCDEF' }],
    ['speaker:start', { kind: 'room', isVisible: true, isResuming: true, screenId: expect.stringMatching(/^[a-f0-9]{32}$/) }],
  ]))
})

test('a deleted space closes for good', async () => {
  await socket.answer(snapshot(1, []))
  socket.fire('space:closed', 'deleted')
  expect(session.store.getState().closed).toBe('deleted')
  expect(socket.connected).toBe(false)
})

test('says whether it can be seen for as long as it is a speaker, with or without a song', async () => {
  await socket.answer(snapshot(1, []))
  session.setPageVisible(false)
  expect(socket.sentOf('speaker:visibility')).toEqual([])
  await session.startSpeaker('room')
  expect(socket.sentOf('speaker:start')).toEqual([expect.objectContaining({ kind: 'room', isVisible: false })])
  session.setPageVisible(true)
  session.setPlayerInView(false)
  session.setPageVisible(false)
  session.setPageVisible(true)
  // The song ended, so there is no player left to be out of view.
  session.setPlayerInView(true)
  expect(socket.sentOf('speaker:visibility')).toEqual([{ isVisible: true }, { isVisible: false }, { isVisible: true }])
})

test('starting again after a dropped connection is not the same as someone pressing play', async () => {
  await socket.answer(snapshot(1, []))
  await session.startSpeaker('room')
  socket.disconnect()
  socket.connect()
  await socket.answer(snapshot(2, []))
  await vi.waitFor(() => expect(socket.sentOf('speaker:start')).toHaveLength(2))
  const [pressed, resumed] = socket.sentOf('speaker:start') as { isResuming: boolean; screenId: string }[]
  expect([pressed!.isResuming, resumed!.isResuming]).toEqual([false, true])
  expect(resumed!.screenId).toBe(pressed!.screenId)

  socket.disconnect()
  await session.startSpeaker('room')
  socket.connect()
  await socket.answer(snapshot(3, []))
  await vi.waitFor(() => expect(socket.sentOf('speaker:start')).toHaveLength(3))
  expect(socket.sentOf('speaker:start')[2]).toMatchObject({ isResuming: false })
})

test('keeps trying when the server has a bad moment, and stops at a real refusal', async () => {
  vi.useFakeTimers()
  try {
    socket.active = false
    const connect = vi.spyOn(socket, 'connect')
    socket.fire('connect_error', new Error('server-error'))
    expect(session.store.getState()).toMatchObject({ refusal: null, isConnected: false })
    await vi.advanceTimersByTimeAsync(6000)
    expect(connect).toHaveBeenCalledTimes(1)

    socket.refuse('server-error')
    await vi.advanceTimersByTimeAsync(6000)
    expect(session.store.getState().refusal).toBeNull()
    await socket.answer(snapshot(1, [entry('a')]))
    expect(live().queue).toHaveLength(1)

    socket.disconnect()
    socket.connect()
    socket.refuse('removed-from-space')
    await vi.advanceTimersByTimeAsync(6000)
    expect(session.store.getState().refusal?.code).toBe('removed-from-space')
    expect(socket.connected).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})

test('leaving the page ends the trying', async () => {
  vi.useFakeTimers()
  try {
    socket.active = false
    const connect = vi.spyOn(socket, 'connect')
    socket.fire('connect_error', new Error('server-error'))
    session.disconnect()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(connect).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})
