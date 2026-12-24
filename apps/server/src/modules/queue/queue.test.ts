import { expect, test, vi } from 'vitest'
import { useTestApp } from '../../test/test-app.ts'

const server = useTestApp()

test('a song someone adds appears for everyone, with its colours', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  const [hostTab, guestTab] = [await host.open(code), await guest.open(code)]

  expect(await guest.add(code, 'fakesong005')).toMatchObject({ status: 201, body: { outcome: 'added' } })
  await vi.waitFor(() => {
    // Titles stay exactly as YouTube gives them.
    expect(hostTab.waiting).toEqual(['बारिश &amp; चाय'])
    expect(guestTab.waiting).toEqual(hostTab.waiting)
  })
  const entry = hostTab.entry('बारिश &amp; चाय')
  expect(entry.addedBy).toBe(guestTab.snapshot.viewerId)
  for (const colour of entry.colours) expect(colour).toMatch(/^#[0-9a-f]{6}$/)
})

test('adding a waiting song votes for it instead', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  await host.add(code, 'fakesong001')
  expect((await guest.add(code, 'fakesong001')).body.outcome).toBe('voted')
  expect((await guest.add(code, 'fakesong001')).body.outcome).toBe('already-voted')
  const tab = await guest.open(code)
  expect(tab.waiting).toHaveLength(1)
  expect(tab.entry('Night Bus Home').voterIds).toEqual([tab.snapshot.viewerId])
})

test('two people adding the same song at once make one entry', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  const outcomes = await Promise.all([host.add(code, 'fakesong001'), guest.add(code, 'fakesong001')])
  expect(outcomes.map((o) => o.body.outcome).toSorted()).toEqual(['added', 'voted'])
  expect((await host.open(code)).waiting).toHaveLength(1)
})

test('one vote each, however often the button is pressed', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const { body } = await host.add(code, 'fakesong001')
  await Promise.all([host.vote(code, body.entryId), host.vote(code, body.entryId), host.vote(code, body.entryId)])
  const tab = await host.open(code)
  expect(tab.entry('Night Bus Home').voterIds).toHaveLength(1)

  await host.unvote(code, body.entryId)
  await host.unvote(code, body.entryId)
  await vi.waitFor(() => expect(tab.entry('Night Bus Home').voterIds).toHaveLength(0))
})

test('many votes at the same moment are all counted, in order and without gaps', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const { body } = await host.add(code, 'fakesong001')
  const guests = await Promise.all(Array.from({ length: 12 }, (_, i) => server.guest(code, `Guest ${i}`)))
  const tab = await host.open(code)
  await Promise.all(guests.map((guest) => guest.vote(code, body.entryId)))
  await vi.waitFor(() => expect(tab.entry('Night Bus Home').voterIds).toHaveLength(12))
  expect(tab.missedPatches).toBe(0)
})

test('guests are limited in what they can add, hosts are not', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  expect((await guest.add(code, 'fakesong006')).error?.code).toBe('song-too-long')
  expect((await host.add(code, 'fakesong006')).status).toBe(201)
  expect((await host.add(code, 'fakesong007')).error?.code).toBe('song-is-live')
  expect((await host.add(code, 'nosuchvideo')).error?.code).toBe('song-unavailable')

  for (const id of ['001', '002', '003', '004', '005']) expect((await guest.add(code, `fakesong${id}`)).status).toBe(201)
  expect((await guest.add(code, 'fakesong008')).error?.code).toBe('too-many-songs')
  expect((await host.add(code, 'fakesong008')).status).toBe(201)
})

test('a queue holds 200 waiting songs', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const space = await server.app.db.space.findUniqueOrThrow({ where: { code } })
  const song = { title: 'Filler', channel: 'Filler', thumbnailUrl: 'x', firstColour: '#000000', secondColour: '#ffffff' }
  await server.app.db.entry.createMany({ data: Array.from({ length: 200 }, (_, i) => ({ ...song, spaceId: space.id, videoId: `filler${i}` })) })
  expect((await host.add(code, 'fakesong001')).error?.code).toBe('queue-full')
})

test('guests remove their own songs, hosts any', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  const { body: hosts } = await host.add(code, 'fakesong001')
  const { body: guests } = await guest.add(code, 'fakesong002')
  const { body: another } = await guest.add(code, 'fakesong003')
  const tab = await host.open(code)

  expect((await guest.send('DELETE', `/api/spaces/${code}/entries/${hosts.entryId}`)).status).toBe(403)
  expect((await guest.send('DELETE', `/api/spaces/${code}/entries/${guests.entryId}`)).status).toBe(204)
  expect((await host.send('DELETE', `/api/spaces/${code}/entries/${another.entryId}`)).status).toBe(204)
  await vi.waitFor(() => expect(tab.waiting).toEqual(['Night Bus Home']))
})

test('songs in one space cannot be touched through another', async () => {
  const [host, other] = [await server.host(), await server.host()]
  const [code, otherCode] = [await host.createSpace(), await other.createSpace()]
  const { body } = await host.add(code, 'fakesong001')
  expect((await other.vote(otherCode, body.entryId)).status).toBe(404)
  await other.send('DELETE', `/api/spaces/${otherCode}/entries/${body.entryId}`)
  expect((await host.open(code)).waiting).toEqual(['Night Bus Home'])
})
