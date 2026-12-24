import { PLAYER_MISSING_CODE } from '@musicspace/contracts'
import { expect, test, vi } from 'vitest'
import type { Person, Tab } from '../../test/person.ts'
import { useTestApp } from '../../test/test-app.ts'

const server = useTestApp()

const [NIGHT_BUS, SECOND_SIDE, BAKELITE, NEEDLE] = ['fakesong001', 'fakesong002', 'fakesong003', 'fakesong004'] as const

interface Party {
  host: Person
  code: string
  stage: Tab
}

/** A host with an open stage and some songs waiting, in this order. */
async function party(...songs: string[]): Promise<Party> {
  const host = await server.host()
  const code = await host.createSpace()
  for (const song of songs) await host.add(code, song)
  return { host, code, stage: await host.open(code) }
}

/** Moves time on and lets the server notice. */
async function later(ms: number): Promise<void> {
  server.skip(ms)
  await server.app.playback.tick()
}

const soon = (check: () => void) => vi.waitFor(check, { timeout: 3000, interval: 10 })
const playing = (tab: Tab, title: string) => soon(() => expect([tab.current, tab.clock.state]).toEqual([title, 'playing']))
/** Gives anything that should NOT happen a fair chance to happen. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 150))

test('the top song starts when a speaker does, and the rest wait their turn by votes', async () => {
  const { host, code, stage } = await party(NIGHT_BUS, SECOND_SIDE, BAKELITE)
  await host.vote(code, stage.entry('Bakelite Morning').id)
  expect(stage.current).toBeNull()
  expect((await stage.speak('room')).ok).toBe(true)
  await playing(stage, 'Bakelite Morning')
  expect(stage.waiting).toEqual(['Night Bus Home', 'Second Side'])
})

test('with a speaker ready and nothing playing, an added song starts by itself', async () => {
  const { host, code, stage } = await party()
  await stage.speak('room')
  expect(stage.current).toBeNull()
  await host.add(code, NIGHT_BUS)
  await playing(stage, 'Night Bus Home')
})

test('voting never disturbs the song that is playing', async () => {
  const { host, code, stage } = await party(NIGHT_BUS, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  stage.report(7)
  await soon(() => expect(stage.clock.positionSeconds).toBeGreaterThanOrEqual(7))
  await host.vote(code, stage.entry('Second Side').id)
  await soon(() => expect(stage.entry('Second Side').voterIds).toHaveLength(1))
  expect(stage.current).toBe('Night Bus Home')
  expect(stage.clock.positionSeconds).toBeGreaterThanOrEqual(7)
})

test('when a song ends the next one starts, and each plays exactly once', async () => {
  const { stage } = await party(NIGHT_BUS, SECOND_SIDE, BAKELITE)
  await stage.speak('room')
  const played: (string | null)[] = []
  for (const title of ['Night Bus Home', 'Second Side', 'Bakelite Morning']) {
    await playing(stage, title)
    played.push(stage.current)
    server.skip(12_000)
    stage.ended()
  }
  await soon(() => expect(stage.clock.state).toBe('idle'))
  expect(played).toEqual(['Night Bus Home', 'Second Side', 'Bakelite Morning'])
  expect(stage.snapshot.space.entries.map((entry) => entry.status)).toEqual(['played', 'played', 'played'])
})

test('one ending reported many times moves on once', async () => {
  const { stage } = await party(NIGHT_BUS, SECOND_SIDE, BAKELITE)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  const { entryId } = stage.clock
  server.skip(12_000)
  for (let i = 0; i < 5; i++) stage.ended(entryId)
  await playing(stage, 'Second Side')
  await settle()
  expect(stage.current).toBe('Second Side')
})

test('an ending that comes too early, or from someone who is not the lead, is ignored', async () => {
  const { code, stage } = await party(NIGHT_BUS, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  stage.ended()
  const listener = await (await server.guest(code, 'Asha')).open(code)
  await listener.speak('personal')
  server.skip(12_000)
  listener.ended()
  listener.failed(150)
  listener.report(99)
  await settle()
  expect(stage.current).toBe('Night Bus Home')
  expect(stage.clock.positionSeconds).toBeLessThan(20)
})

test('only the host can skip, pause, resume, or pick a song', async () => {
  const { host, code, stage } = await party(NIGHT_BUS, SECOND_SIDE, BAKELITE)
  const guest = await server.guest(code, 'Asha')
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  const endingEntryId = stage.clock.entryId

  for (const [action, body] of [['skip', { endingEntryId }], ['pause', {}], ['resume', {}], ['without-room', {}], ['play-now', { endingEntryId, entryId: stage.entry('Second Side').id }]] as const) {
    expect((await guest.playback(code, action, body)).status).toBe(403)
  }
  expect((await (await guest.open(code)).speak('room')).ok).toBe(false)

  await host.playback(code, 'pause')
  await soon(() => expect(stage.clock.state).toBe('paused'))
  await host.playback(code, 'resume')
  await playing(stage, 'Night Bus Home')
  await host.playback(code, 'play-now', { endingEntryId, entryId: stage.entry('Bakelite Morning').id })
  await playing(stage, 'Bakelite Morning')
  expect(stage.entry('Night Bus Home').status).toBe('skipped')
  expect(stage.waiting).toEqual(['Second Side'])
})

test('two skips of the same song skip one song', async () => {
  const { host, code, stage } = await party(NIGHT_BUS, SECOND_SIDE, BAKELITE)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  const body = { endingEntryId: stage.clock.entryId }
  const answers = await Promise.all([host.playback(code, 'skip', body), host.playback(code, 'skip', body)])
  expect(answers.map((a) => a.status).toSorted()).toEqual([204, 409])
  await playing(stage, 'Second Side')
})

test('pausing holds the position', async () => {
  const { host, code, stage } = await party(NEEDLE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  stage.report(40)
  await soon(() => expect(stage.clock.positionSeconds).toBeGreaterThanOrEqual(40))
  await host.playback(code, 'pause')
  await soon(() => expect(stage.clock.state).toBe('paused'))
  server.skip(60_000)
  await host.playback(code, 'resume')
  await playing(stage, 'Needle Drop')
  expect(stage.clock.positionSeconds).toBeGreaterThanOrEqual(40)
  expect(stage.clock.positionSeconds).toBeLessThan(43)
})

test('when the room speaker drops out nobody plays through the queue, and it resumes where it was', async () => {
  const { host, code, stage } = await party(NEEDLE, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  const phone = await host.open(code)
  const listener = await (await server.guest(code, 'Far away')).open(code)
  await listener.speak('personal')
  stage.report(50)
  await soon(() => expect(phone.clock.positionSeconds).toBeGreaterThanOrEqual(50))
  stage.close()

  await soon(() => expect(phone.clock.lead).toBeNull())
  expect(phone.clock.state).toBe('playing')
  await later(11_000)
  await soon(() => expect(phone.clock).toMatchObject({ state: 'interrupted', trouble: 'room-lost', lead: null }))
  await later(300_000)
  expect(phone.current).toBe('Needle Drop')

  const again = await host.open(code)
  await again.speak('room')
  await playing(phone, 'Needle Drop')
  expect(phone.clock.trouble).toBeNull()
  expect(phone.clock.positionSeconds).toBeGreaterThanOrEqual(50)
  expect(phone.clock.positionSeconds).toBeLessThan(55)
})

test('a stage that reloads within 10 seconds carries on without anyone being told', async () => {
  const { host, code, stage } = await party(NEEDLE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  const phone = await host.open(code)
  stage.close()
  await later(4_000)
  const again = await host.open(code)
  await again.speak('room')
  await later(8_000)
  expect(phone.clock.trouble).toBeNull()
  await playing(phone, 'Needle Drop')
})

test('the 10 seconds count from when the speaker was last heard, not from when its connection was found dead', async () => {
  const { host, code, stage } = await party(NEEDLE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  const phone = await host.open(code)
  stage.report(20)
  await soon(() => expect(phone.clock.positionSeconds).toBeGreaterThanOrEqual(20))
  server.skip(9_000)
  stage.close()
  await soon(() => expect(phone.clock.lead).toBeNull())
  await later(4_000)
  await soon(() => expect(phone.clock.trouble).toBe('room-lost'))
})

test('the host can carry on without the room, and a friend elsewhere becomes the lead', async () => {
  const { host, code, stage } = await party(NEEDLE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  const phone = await host.open(code)
  const listener = await (await server.guest(code, 'Far away')).open(code)
  await listener.speak('personal')
  stage.close()
  await soon(() => expect(phone.clock.lead).toBeNull())
  await later(11_000)
  await soon(() => expect(phone.clock.state).toBe('interrupted'))

  expect((await host.playback(code, 'without-room')).status).toBe(204)
  await playing(phone, 'Needle Drop')
  expect(phone.clock.lead).toEqual({ speakerId: listener.socket.id, memberId: listener.snapshot.viewerId, kind: 'personal' })
})

test('in a fully remote group the next person takes over', async () => {
  const { host, code, stage } = await party(NEEDLE, SECOND_SIDE)
  const [first, second] = [await (await server.guest(code, 'First')).open(code), await (await server.guest(code, 'Second')).open(code)]
  await first.speak('personal')
  server.skip(5)
  await second.speak('personal')
  await playing(second, 'Needle Drop')
  expect(second.clock.lead?.memberId).toBe(first.snapshot.viewerId)

  first.close()
  await soon(() => expect(second.clock.lead).toBeNull())
  // Something else changing in those 10 seconds doesn't hurry it.
  await host.vote(code, stage.entry('Second Side').id)
  await soon(() => expect(second.entry('Second Side').voterIds).toHaveLength(1))
  await settle()
  expect(second.clock.lead).toBeNull()
  await later(11_000)
  await soon(() => expect(second.clock.lead?.memberId).toBe(second.snapshot.viewerId))
  expect(second.clock.state).toBe('playing')

  second.socket.emit('speaker:stop')
  await soon(() => expect(second.clock.state).toBe('interrupted'))
  expect(second.clock.trouble).toBeNull()
})

test('a second stage takes over from the first, which is told to go quiet', async () => {
  const { host, code, stage } = await party(NEEDLE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  const other = await host.open(code)
  await other.speak('room')
  await soon(() => expect(stage.stopped).toBe(1))
  expect(other.clock.lead?.kind).toBe('room')
  other.report(30)
  stage.report(99)
  await soon(() => expect(other.clock.positionSeconds).toBeGreaterThanOrEqual(30))
  await settle()
  expect(other.clock.positionSeconds).toBeLessThan(40)
})

test('a blocked video is marked and the queue moves on', async () => {
  const { stage } = await party(NIGHT_BUS, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  stage.failed(150)
  await playing(stage, 'Second Side')
  expect(stage.entry('Night Bus Home').status).toBe('unplayable')
})

test('after three failures in a row it slows down instead of using up the queue', async () => {
  const { stage } = await party(NIGHT_BUS, SECOND_SIDE, BAKELITE, NEEDLE)
  await stage.speak('room')
  for (const title of ['Night Bus Home', 'Second Side', 'Bakelite Morning']) {
    await playing(stage, title)
    stage.failed(5)
  }
  await soon(() => expect(stage.clock).toMatchObject({ state: 'interrupted', trouble: 'songs-failing' }))
  await later(30_000)
  expect(stage.clock.state).toBe('interrupted')
  await later(31_000)
  await playing(stage, 'Needle Drop')
  stage.report(3)
  await soon(() => expect(stage.clock.trouble).toBeNull())
})

test('a fault in our own player setup pauses, and keeps every song', async () => {
  const { host, code, stage } = await party(NIGHT_BUS, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  stage.failed(153)
  await soon(() => expect(stage.clock).toMatchObject({ state: 'paused', trouble: 'player-setup' }))
  expect(stage.current).toBe('Night Bus Home')
  await host.playback(code, 'resume')
  await playing(stage, 'Night Bus Home')
  expect(stage.clock.trouble).toBeNull()
})

test('a song that stops moving is reloaded after a minute, then passed over', async () => {
  const { stage } = await party(NEEDLE, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  stage.report(20)
  stage.report(20, 'stalled')
  await soon(() => expect(stage.clock.isStalled).toBe(true))
  expect(stage.clock.positionSeconds).toBe(20)
  await later(61_000)
  await soon(() => expect(stage.reloads).toBe(1))
  expect(stage.current).toBe('Needle Drop')
  await later(61_000)
  await playing(stage, 'Second Side')
})

test('while the stage is hidden the song finishes but the next one waits', async () => {
  const { stage } = await party(NIGHT_BUS, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  stage.report(1)
  stage.show(false)
  await settle()
  expect(stage.clock.state).toBe('playing')
  server.skip(12_000)
  stage.ended()
  await soon(() => expect(stage.clock).toMatchObject({ state: 'interrupted', trouble: 'stage-hidden' }))
  expect(stage.current).toBe('Second Side')
  stage.show(true)
  await playing(stage, 'Second Side')
})

test('clearing empties the queue, stops the song, and makes the group remote again', async () => {
  const { host, code, stage } = await party(NIGHT_BUS, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  expect(stage.clock.isFullyRemote).toBe(false)
  expect((await host.send('POST', `/api/spaces/${code}/clear`)).status).toBe(204)
  await soon(() => expect(stage.clock).toMatchObject({ state: 'idle', entryId: null, isFullyRemote: true }))
  expect(stage.snapshot.space.entries).toEqual([])
})

test('yesterday\'s queue waits for the host to keep or clear it', async () => {
  const { host, code, stage } = await party(NIGHT_BUS)
  server.skip(13 * 60 * 60 * 1000)
  await stage.speak('room')
  await soon(() => expect(stage.clock).toMatchObject({ state: 'idle', trouble: 'old-queue' }))
  expect((await (await server.guest(code, 'Asha')).send('POST', `/api/spaces/${code}/keep`)).status).toBe(403)
  await host.send('POST', `/api/spaces/${code}/keep`)
  await playing(stage, 'Night Bus Home')
})

test('a restarted server remembers the song and where it was, and waits for the speaker', async () => {
  const { host, code, stage } = await party(NEEDLE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  stage.report(25)
  await vi.waitFor(async () => {
    const saved = await server.app.db.space.findUniqueOrThrow({ where: { code } })
    expect(saved.positionSeconds).toBe(25)
  })
  stage.close()
  await server.app.playback.start()
  const saved = await server.app.db.space.findUniqueOrThrow({ where: { code } })
  expect(saved).toMatchObject({ playback: 'interrupted', positionSeconds: 25 })
  const phone = await host.open(code)
  expect(phone.current).toBe('Needle Drop')
})

test('a song added while the stage is idle and hidden waits, then starts when the stage is seen again', async () => {
  const { host, code, stage } = await party()
  await stage.speak('room')
  stage.show(false)
  await host.add(code, NIGHT_BUS)
  await soon(() => expect(stage.clock).toMatchObject({ state: 'interrupted', trouble: 'stage-hidden' }))
  expect(stage.current).toBe('Night Bus Home')
  stage.show(true)
  await playing(stage, 'Night Bus Home')
})

test('a stage that starts while hidden waits to be seen', async () => {
  const { stage } = await party(NIGHT_BUS)
  await stage.speak('room', { isVisible: false })
  await soon(() => expect(stage.clock).toMatchObject({ state: 'interrupted', trouble: 'stage-hidden' }))
  await later(130_000)
  await later(130_000)
  expect(stage.current).toBe('Night Bus Home')
  stage.show(true)
  await playing(stage, 'Night Bus Home')
})

test('a stage that is hidden before its song has begun waits, but a song that has begun carries on', async () => {
  const { stage } = await party(NEEDLE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  stage.show(false)
  await soon(() => expect(stage.clock.trouble).toBe('stage-hidden'))
  stage.show(true)
  await playing(stage, 'Needle Drop')
  stage.report(0.4)
  stage.show(false)
  await settle()
  expect(stage.clock.state).toBe('playing')
})

test('with no speaker connected, the host\'s answers still reach every screen', async () => {
  const { host, code, stage } = await party(NIGHT_BUS)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  const phone = await host.open(code)
  stage.close()
  await soon(() => expect(phone.clock.lead).toBeNull())
  await later(11_000)
  await soon(() => expect(phone.clock.trouble).toBe('room-lost'))
  await later(1000)
  await host.playback(code, 'without-room')
  await soon(() => expect(phone.clock).toMatchObject({ isFullyRemote: true, trouble: null }))

  server.skip(13 * 60 * 60 * 1000)
  await host.add(code, SECOND_SIDE)
  await soon(() => expect(phone.clock.trouble).toBe('old-queue'))
  await host.send('POST', `/api/spaces/${code}/keep`)
  await soon(() => expect(phone.clock.trouble).toBeNull())
})

test('after clearing, a stage that plays again and drops out is not replaced by a friend elsewhere', async () => {
  const { host, code, stage } = await party(NIGHT_BUS)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  const friend = await (await server.guest(code, 'Far away')).open(code)
  await friend.speak('personal')
  await host.send('POST', `/api/spaces/${code}/clear`)
  await host.add(code, SECOND_SIDE)
  await playing(friend, 'Second Side')
  stage.close()
  await soon(() => expect(friend.clock.lead).toBeNull())
  await later(11_000)
  await soon(() => expect(friend.clock).toMatchObject({ lead: null, trouble: 'room-lost' }))
})

test('a screen that wakes up does not take the music back from the one that replaced it', async () => {
  const { host, code, stage } = await party(NIGHT_BUS)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  const second = await host.open(code)
  await second.speak('room')
  await soon(() => expect(second.clock.lead?.speakerId).toBe(second.socket.id))
  const woken = await host.open(code)
  await woken.speak('room', { isResuming: true, screenId: stage.screenId })
  await soon(() => expect(woken.stopped).toBe(1))
  expect(second.stopped).toBe(0)
  expect(second.clock.lead?.speakerId).toBe(second.socket.id)
})

test('a screen that reconnects before its old connection is missed keeps the music', async () => {
  const { host, code, stage } = await party(NIGHT_BUS)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  const again = await host.open(code)
  await again.speak('room', { isResuming: true, screenId: stage.screenId })
  await soon(() => expect(again.clock.lead?.speakerId).toBe(again.socket.id))
  expect(again.stopped).toBe(0)
})

test('a speaker that stops or disconnects while it is starting does not stay', async () => {
  const { host, code, stage } = await party(NIGHT_BUS)
  const phone = await host.open(code)
  const start = { kind: 'room', screenId: stage.screenId, isVisible: true, isResuming: false } as const
  stage.socket.emit('speaker:start', start, () => undefined)
  stage.socket.emit('speaker:stop')
  await settle()
  expect(phone.clock.lead).toBeNull()

  for (let i = 0; i < 5; i++) {
    const tab = await host.open(code)
    // Something else is using the space, so the start has to wait its turn.
    const busy = host.vote(code, phone.entry('Night Bus Home').id)
    tab.socket.emit('speaker:start', { ...start, screenId: tab.screenId }, () => undefined)
    setTimeout(() => tab.close(), 1)
    await busy
  }
  await settle()
  await later(11_000)
  await settle()
  expect(phone.clock.lead).toBeNull()
})

test('the host\'s own choice is played at once, even while failing songs are slowed down', async () => {
  const { host, code, stage } = await party(NIGHT_BUS, SECOND_SIDE, BAKELITE, NEEDLE, 'fakesong005')
  await stage.speak('room')
  for (const title of ['Night Bus Home', 'Second Side', 'Bakelite Morning']) {
    await playing(stage, title)
    stage.failed(5)
  }
  await soon(() => expect(stage.clock.trouble).toBe('songs-failing'))
  await host.playback(code, 'play-now', { entryId: stage.snapshot.space.entries.find((e) => e.videoId === 'fakesong005')!.id, endingEntryId: stage.clock.entryId })
  await soon(() => expect(stage.clock.state).toBe('playing'))
})

test('skipping past a setup fault clears its warning', async () => {
  const { host, code, stage } = await party(NIGHT_BUS, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  stage.failed(153)
  await soon(() => expect(stage.clock.trouble).toBe('player-setup'))
  await host.playback(code, 'skip', { endingEntryId: stage.clock.entryId })
  await playing(stage, 'Second Side')
  expect(stage.clock.trouble).toBeNull()
})

test('if the database fails as a stage is given up on, the pause is only late', async () => {
  const { host, code, stage } = await party(NIGHT_BUS)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  const phone = await host.open(code)
  stage.close()
  await soon(() => expect(phone.clock.lead).toBeNull())
  const { db } = server.app
  const save = db.$transaction.bind(db) as unknown as (work: (tx: unknown) => Promise<unknown>) => Promise<unknown>
  const failing = vi.spyOn(db, '$transaction').mockImplementation(((work: (tx: unknown) => Promise<unknown>) =>
    save(async (tx) => {
      await work(tx)
      throw new Error('The database went away')
    })) as never)
  await later(11_000)
  failing.mockRestore()
  await later(1000)
  await soon(() => expect(phone.clock).toMatchObject({ state: 'interrupted', trouble: 'room-lost' }))
})

test('a hidden stage that reconnects with a new player keeps its song until it is seen', async () => {
  const { host, code, stage } = await party(NEEDLE, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  stage.report(20)
  stage.show(false)
  await settle()
  expect(stage.clock.state).toBe('playing')
  stage.close()
  const again = await host.open(code)
  await again.speak('room', { isResuming: true, isVisible: false, screenId: stage.screenId })
  await soon(() => expect(again.clock).toMatchObject({ state: 'interrupted', trouble: 'stage-hidden' }))
  await later(130_000)
  await later(130_000)
  expect(again.current).toBe('Needle Drop')
  again.show(true)
  await playing(again, 'Needle Drop')
  expect(again.clock.positionSeconds).toBeGreaterThanOrEqual(20)
})

test('a hidden song that gets stuck waits to be seen, because its new player may not start unseen', async () => {
  const { stage } = await party(NEEDLE, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  stage.report(20)
  stage.show(false)
  stage.report(20, 'stalled')
  await soon(() => expect(stage.clock.isStalled).toBe(true))
  await later(61_000)
  await soon(() => expect(stage.reloads).toBe(1))
  await soon(() => expect(stage.clock).toMatchObject({ state: 'interrupted', trouble: 'stage-hidden' }))
  await later(130_000)
  await settle()
  expect(stage.current).toBe('Needle Drop')
})

test('a short drop never stops the music, for a hidden stage or for friends elsewhere', async () => {
  const { host, code, stage } = await party(NEEDLE, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  const friend = await (await server.guest(code, 'Far away')).open(code)
  await friend.speak('personal')
  stage.report(20)
  stage.show(false)
  await soon(() => expect(friend.clock.positionSeconds).toBeGreaterThanOrEqual(20))
  const entryId = stage.clock.entryId
  stage.close()
  await soon(() => expect(friend.clock.lead).toBeNull())
  expect(friend.clock).toMatchObject({ state: 'playing', isStalled: false })

  await later(4_000)
  const again = await host.open(code)
  await again.speak('room', { isResuming: true, isVisible: false, screenId: stage.screenId, playingEntryId: entryId })
  await settle()
  expect(again.clock).toMatchObject({ state: 'playing', isStalled: false, trouble: null, lead: { speakerId: again.socket.id } })
  expect(again.clock.positionSeconds).toBeGreaterThanOrEqual(24)
})

test('a hidden stage that is given up on but never stopped playing carries on from its own place', async () => {
  const { host, code, stage } = await party(NEEDLE, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  stage.report(20)
  stage.show(false)
  const phone = await host.open(code)
  const entryId = stage.clock.entryId
  stage.close()
  await soon(() => expect(phone.clock.lead).toBeNull())
  await later(11_000)
  await soon(() => expect(phone.clock).toMatchObject({ state: 'interrupted', trouble: 'room-lost' }))
  // Paused where the stage was last heard, not where it would have been by now.
  expect(phone.clock.positionSeconds).toBeLessThan(25)
  await later(1_000)

  const again = await host.open(code)
  await again.speak('room', { isResuming: true, isVisible: false, screenId: stage.screenId, playingEntryId: entryId })
  // Stalled means that everyone waits for the lead to say where it is.
  await soon(() => expect(again.clock).toMatchObject({ state: 'playing', isStalled: true, trouble: null }))
  again.report(33)
  await soon(() => expect(phone.clock).toMatchObject({ state: 'playing', isStalled: false }))
  expect(phone.clock.positionSeconds).toBeGreaterThanOrEqual(33)
})

test('a stage that says it still has another song playing is treated as a new player', async () => {
  const { host, code, stage } = await party(NEEDLE, SECOND_SIDE)
  await stage.speak('room')
  await playing(stage, 'Needle Drop')
  stage.report(20)
  stage.show(false)
  await settle()
  const other = stage.entry('Second Side').id
  stage.close()
  const again = await host.open(code)
  await again.speak('room', { isResuming: true, isVisible: false, screenId: stage.screenId, playingEntryId: other })
  await soon(() => expect(again.clock).toMatchObject({ state: 'interrupted', trouble: 'stage-hidden' }))
})

test('a screen that cannot load the player is not mistaken for YouTube refusing this site', async () => {
  const { host, code, stage } = await party(NIGHT_BUS)
  await stage.speak('room')
  await playing(stage, 'Night Bus Home')
  stage.failed(PLAYER_MISSING_CODE)
  await soon(() => expect(stage.clock).toMatchObject({ state: 'paused', trouble: 'player-missing' }))
  await host.playback(code, 'resume')
  await playing(stage, 'Night Bus Home')
  expect(stage.clock.trouble).toBeNull()
})
