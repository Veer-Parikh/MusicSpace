import { expect, test, vi } from 'vitest'
import { useTestApp } from '../../test/test-app.ts'

const server = useTestApp()

test('someone registers, signs out and signs in again', async () => {
  const mira = server.person()
  expect((await mira.register('Mira')).status).toBe(200)
  expect((await mira.send('GET', '/api/spaces')).status).toBe(200)

  await mira.send('POST', '/api/auth/sign-out', {})
  expect((await mira.send('GET', '/api/spaces')).status).toBe(401)

  const signIn = { email: 'mira@example.test', password: 'correct-horse' }
  expect((await mira.send('POST', '/api/auth/sign-in/email', signIn)).status).toBe(200)
  expect((await mira.send('GET', '/api/spaces')).status).toBe(200)
})

test('short passwords and wrong passwords are refused', async () => {
  const person = server.person()
  expect((await person.register('Shorty', 'shorty@example.test', 'x')).status).toBe(400)
  await server.host('Nadia')
  const wrong = await person.send('POST', '/api/auth/sign-in/email', { email: 'nadia@example.test', password: 'not-the-password' })
  expect(wrong.status).toBe(401)
})

test('a made-up login is treated as no login', async () => {
  const answer = await server.person().send('GET', '/api/spaces', undefined, { cookie: 'musicspace.session_token=nonsense' })
  expect(answer.status).toBe(401)
  expect(answer.error?.code).toBe('not-signed-in')
})

test('a forgotten password can be reset once, and old logins stop working', async () => {
  const old = await server.host('Forgetful')
  const elsewhere = server.person()
  const ask = { email: 'forgetful@example.test', redirectTo: 'http://web.test/reset-password' }
  expect((await elsewhere.send('POST', '/api/auth/request-password-reset', ask)).status).toBe(200)
  expect(server.resets).toHaveLength(1)

  const token = new URL(server.resets[0]!.url).pathname.split('/').at(-1)
  const reset = { token, newPassword: 'a-brand-new-one' }
  expect((await elsewhere.send('POST', '/api/auth/reset-password', reset)).status).toBe(200)
  expect((await elsewhere.send('POST', '/api/auth/reset-password', reset)).status).toBe(400)
  expect((await old.send('GET', '/api/spaces')).status).toBe(401)

  const signIn = { email: 'forgetful@example.test', password: 'a-brand-new-one' }
  expect((await elsewhere.send('POST', '/api/auth/sign-in/email', signIn)).status).toBe(200)
})

test('asking to reset an unknown address looks the same as a known one', async () => {
  const before = server.resets.length
  const answer = await server.person().send('POST', '/api/auth/request-password-reset', { email: 'nobody@example.test' })
  expect(answer.status).toBe(200)
  expect(server.resets).toHaveLength(before)
})

test('a guest who registers keeps their place, songs and votes', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  const { body: added } = await guest.add(code, 'fakesong001')
  await guest.vote(code, added.entryId)

  expect((await guest.register('Asha')).status).toBe(200)

  const tab = await guest.open(code)
  const song = tab.entry('Night Bus Home')
  expect(song.addedBy).toBe(tab.snapshot.viewerId)
  expect(song.voterIds).toEqual([tab.snapshot.viewerId])
})

test('a host who joined their own space as a guest is not in it twice after signing in', async () => {
  const host = await server.host('Twice')
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Twice too')
  const { body: added } = await guest.add(code, 'fakesong002')
  await guest.vote(code, added.entryId)
  await host.vote(code, added.entryId)
  const stage = await host.open(code)
  expect(stage.entry('Second Side').voterIds).toHaveLength(2)

  await guest.send('POST', '/api/auth/sign-in/email', { email: 'twice@example.test', password: 'correct-horse' })

  await vi.waitFor(() => expect(stage.entry('Second Side').voterIds).toEqual([stage.snapshot.viewerId]))
  expect(stage.entry('Second Side').addedBy).toBe(stage.snapshot.viewerId)
  expect(stage.snapshot.space.members.map((member) => member.id)).toEqual([stage.snapshot.viewerId])
  expect(stage.missedPatches).toBe(0)
  const tab = await guest.open(code)
  expect(tab.snapshot.isHost).toBe(true)
  expect(tab.entry('Second Side').addedBy).toBe(tab.snapshot.viewerId)
  expect(tab.entry('Second Side').voterIds).toEqual([tab.snapshot.viewerId])
})

test('deleting an account deletes its spaces', async () => {
  const host = await server.host('Leaver')
  const code = await host.createSpace()
  expect((await host.send('POST', '/api/auth/delete-user', { password: 'correct-horse' })).status).toBe(200)
  expect((await server.person().send('GET', `/api/spaces/${code}`)).status).toBe(404)
})

test('a host who removed their own guest self still has their space after signing in', async () => {
  const host = await server.host('Tidy')
  const code = await host.createSpace()
  const phone = await server.guest(code, 'Tidy on a phone')
  const { viewerId } = (await phone.open(code)).snapshot
  await host.send('DELETE', `/api/spaces/${code}/members/${viewerId}`)

  await phone.send('POST', '/api/auth/sign-in/email', { email: 'tidy@example.test', password: 'correct-horse' })

  expect((await phone.open(code)).snapshot.isHost).toBe(true)
  expect((await host.send('PATCH', `/api/spaces/${code}`, { name: 'Still mine' })).status).toBe(204)
})

test('deleting an account tells everyone who has its spaces open', async () => {
  const host = await server.host('Goer')
  const code = await host.createSpace()
  const tab = await (await server.guest(code, 'Asha')).open(code)
  await host.send('POST', '/api/auth/delete-user', { password: 'correct-horse' })
  await vi.waitFor(() => expect(tab.closed).toBe('deleted'))
})
