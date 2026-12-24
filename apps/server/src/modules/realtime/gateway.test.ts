import { applyPatch } from '@musicspace/contracts'
import { expect, test, vi } from 'vitest'
import { useTestApp } from '../../test/test-app.ts'

const server = useTestApp()

test('a lamp lights when someone arrives and darkens a few seconds after they go', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const hostTab = await host.open(code)
  const guest = await server.guest(code, 'Asha')
  const [first, second] = [await guest.open(code), await guest.open(code)]
  const asha = () => hostTab.snapshot.space.members.find((member) => member.name === 'Asha')
  await vi.waitFor(() => expect(asha()?.isConnected).toBe(true))

  first.close()
  await new Promise((resolve) => setTimeout(resolve, 4500))
  expect(asha()?.isConnected).toBe(true)

  second.close()
  await vi.waitFor(() => expect(asha()?.isConnected).toBe(false), 6000)
})

test('a space holds 50 connected people, and always has room for the host', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guests = await Promise.all(Array.from({ length: 51 }, (_, i) => server.guest(code, `Guest ${i}`)))
  await Promise.all(guests.slice(0, 50).map((guest) => guest.open(code)))
  expect(await guests[50]!.tab().tryOpen(code)).toMatchObject({ ok: false, error: { code: 'space-full' } })
  expect((await host.open(code)).snapshot.isHost).toBe(true)
  // Someone already inside can open a second tab.
  expect((await guests[0]!.open(code)).snapshot.space.members.length).toBeGreaterThan(50)
}, 30_000)

test('changes are numbered, so a device can tell that it missed one', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const tab = await host.open(code)
  const before = tab.snapshot
  const patches: Parameters<typeof applyPatch>[1][] = []
  tab.socket.on('space:patch', (patch) => patches.push(patch))
  await host.add(code, 'fakesong001')
  await host.add(code, 'fakesong002')
  await vi.waitFor(() => expect(patches).toHaveLength(2))
  expect(patches.map((patch) => patch.revision)).toEqual([before.revision + 1, before.revision + 2])
  expect(applyPatch(before, patches[1]!)).toBeNull()
})

test('nonsense from a browser gets an error, and the server carries on', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const tab = await host.open(code)
  const send = (event: string, body?: unknown) => tab.socket.timeout(2000).emitWithAck(event as 'space:open', body as never)
  expect(await send('space:open', { code: 7 })).toMatchObject({ ok: false, error: { code: 'bad-request' } })
  expect(await send('speaker:start', null)).toMatchObject({ ok: false, error: { code: 'bad-request' } })
  tab.socket.emit('speaker:report', 'nonsense' as never)
  expect((await host.add(code, 'fakesong001')).status).toBe(201)
})

test('someone who is not signed in cannot connect', async () => {
  const failure = await new Promise<Error>((resolve) => server.person().tab().socket.on('connect_error', resolve))
  expect(failure.message).toBe('not-signed-in')
})
