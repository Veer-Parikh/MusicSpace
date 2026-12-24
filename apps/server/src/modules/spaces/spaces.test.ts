import type { OwnSpace, SpaceSummary } from '@musicspace/contracts'
import { expect, test, vi } from 'vitest'
import { useTestApp } from '../../test/test-app.ts'

const server = useTestApp()

test('a host starts a space and finds it in their list', async () => {
  const host = await server.host()
  const code = await host.createSpace('  Rooftop   party ')
  expect(code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/)
  await host.add(code, 'fakesong001')
  const { body } = await host.send<{ spaces: OwnSpace[] }>('GET', '/api/spaces')
  expect(body.spaces).toMatchObject([{ code, name: 'Rooftop party', waitingSongs: 1 }])
})

test('a space needs a name, and a guest cannot start one', async () => {
  const host = await server.host()
  const nameless = await host.send('POST', '/api/spaces', {})
  expect([nameless.status, nameless.error?.code]).toEqual([400, 'bad-request'])

  const guest = await server.guest(await host.createSpace(), 'Asha')
  expect((await guest.send('POST', '/api/spaces', { name: 'Mine' })).status).toBe(403)
})

test('broken JSON gets a clear answer, not a server error', async () => {
  const host = await server.host()
  const answer = await host.send('POST', '/api/spaces', '{"name":')
  expect([answer.status, answer.error?.code]).toEqual([400, 'bad-request'])
})

test('codes work in lower case, and people can join twice', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = server.person()
  await guest.becomeGuest()
  expect((await guest.send<SpaceSummary>('GET', `/api/spaces/${code.toLowerCase()}`)).body).toEqual({ code, name: 'Friday night', isMember: false, isHost: false })
  expect((await guest.join(code.toLowerCase(), 'Asha')).status).toBe(204)
  expect((await guest.join(code, 'Asha K')).status).toBe(204)

  const tab = await guest.open(code)
  expect(tab.snapshot.space.members.filter((m) => m.name === 'Asha K')).toHaveLength(1)
})

test('people see names, never emails or account ids', async () => {
  const host = await server.host('Private')
  const code = await host.createSpace()
  await host.add(code, 'fakesong001')
  const tab = await (await server.guest(code, 'Asha')).open(code)
  const seen = JSON.stringify(tab.snapshot)
  expect(seen).toContain('Private')
  expect(seen).not.toContain('example.test')
  const user = await server.app.db.user.findUniqueOrThrow({ where: { email: 'private@example.test' } })
  expect(seen).not.toContain(user.id)
})

test('strangers cannot open or change a space', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const stranger = server.person()
  expect((await stranger.add(code, 'fakesong001')).error?.code).toBe('not-signed-in')
  await stranger.becomeGuest()
  expect((await stranger.add(code, 'fakesong001')).error?.code).toBe('not-a-member')
  const reply = await stranger.tab().tryOpen(code)
  expect(reply).toMatchObject({ ok: false, error: { code: 'not-a-member' } })
})

test('requests from other websites are refused', async () => {
  const host = await server.host()
  const elsewhere = await host.send('POST', '/api/spaces', { name: 'Forged' }, { origin: 'https://elsewhere.test' })
  expect(elsewhere.status).toBe(403)

  const tab = host.tab('https://elsewhere.test')
  const failure = await new Promise((resolve) => tab.socket.on('connect_error', resolve))
  expect(failure).toBeInstanceOf(Error)
})

test('only the host can rename, delete or remove people', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  const hostTab = await host.open(code)

  expect((await guest.send('PATCH', `/api/spaces/${code}`, { name: 'Taken over' })).status).toBe(403)
  expect((await guest.send('DELETE', `/api/spaces/${code}`)).status).toBe(403)
  expect((await guest.send('DELETE', `/api/spaces/${code}/members/${hostTab.snapshot.viewerId}`)).status).toBe(403)

  expect((await host.send('PATCH', `/api/spaces/${code}`, { name: 'Late night' })).status).toBe(204)
  await vi.waitFor(() => expect(hostTab.snapshot.space.name).toBe('Late night'))
})

test('a host cannot leave their own space', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  expect((await host.send('POST', `/api/spaces/${code}/leave`)).status).toBe(403)
  expect((await host.add(code, 'fakesong001')).status).toBe(201)
})

test('someone who leaves keeps their songs in the queue, and can come back', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  await guest.add(code, 'fakesong001')
  expect((await guest.send('POST', `/api/spaces/${code}/leave`)).status).toBe(204)
  expect((await guest.add(code, 'fakesong002')).error?.code).toBe('not-a-member')
  expect((await host.open(code)).waiting).toEqual(['Night Bus Home'])

  expect((await guest.join(code, 'Asha')).status).toBe(204)
  expect((await guest.add(code, 'fakesong002')).status).toBe(201)
})

test('removing someone takes their waiting songs and votes, and keeps that browser out', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  const { body: hostSong } = await host.add(code, 'fakesong001')
  await guest.add(code, 'fakesong002')
  await guest.vote(code, hostSong.entryId)
  const [hostTab, guestTab] = [await host.open(code), await guest.open(code)]

  const removed = await host.send('DELETE', `/api/spaces/${code}/members/${guestTab.snapshot.viewerId}`)
  expect(removed.status).toBe(204)
  await vi.waitFor(() => {
    expect(hostTab.waiting).toEqual(['Night Bus Home'])
    expect(hostTab.entry('Night Bus Home').voterIds).toEqual([])
    expect(hostTab.snapshot.space.members.map((m) => m.isHost)).toEqual([true])
    expect(guestTab.closed).toBe('removed')
  })
  expect((await guest.join(code, 'Asha again')).error?.code).toBe('removed-from-space')
  expect((await guest.add(code, 'fakesong003')).error?.code).toBe('removed-from-space')
})

test('deleting a space tells everyone in it', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const tab = await (await server.guest(code, 'Asha')).open(code)
  expect((await host.send('DELETE', `/api/spaces/${code}`)).status).toBe(204)
  await vi.waitFor(() => expect(tab.closed).toBe('deleted'))
  expect((await host.send('GET', `/api/spaces/${code}`)).status).toBe(404)
})

test('someone guessing codes is stopped', async () => {
  const code = await (await server.host()).createSpace()
  const guest = await server.guest(code, 'Asha')
  const person = server.person()
  const statuses = []
  for (let i = 0; i < 32; i++) statuses.push((await person.send('GET', `/api/spaces/ZZZZZ${'23456789ABCDEFGHJKMNPQRSTUVWXYZ'[i % 31]}`)).status)
  expect(statuses[0]).toBe(404)
  expect(statuses.at(-1)).toBe(429)

  // By now even a right guess says nothing, whichever way it is tried. People already inside notice nothing.
  await person.becomeGuest()
  expect((await person.send('GET', `/api/spaces/${code}`)).status).toBe(429)
  expect((await person.join(code, 'Guesser')).status).toBe(429)
  expect((await person.send('POST', `/api/spaces/${code}/leave`)).status).toBe(429)
  expect((await person.send('GET', `/api/spaces/${code}/search?q=mono`)).status).toBe(429)
  expect((await guest.add(code, 'fakesong001')).status).toBe(201)
  expect((await guest.send('GET', `/api/spaces/${code}`)).status).toBe(200)

  const [wrong, right] = [await person.tab().tryOpen('ZZZZZZ'), await person.tab().tryOpen(code)]
  expect([wrong, right].map((reply) => !reply.ok && reply.error.code)).toEqual(['not-a-member', 'not-a-member'])
})
