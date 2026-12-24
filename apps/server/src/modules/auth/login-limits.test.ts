import { expect, test } from 'vitest'
import { useTestApp } from '../../test/test-app.ts'

const server = useTestApp({ NODE_ENV: 'development' })

test('guessing passwords is slowed down, even with an invented address', async () => {
  await server.host('Target')
  const guesser = server.person()
  const statuses: number[] = []
  for (let i = 0; i < 12; i++) {
    const guess = { email: 'target@example.test', password: `guess-number-${i}` }
    const headers = { 'x-forwarded-for': `10.0.0.${i}`, 'x-musicspace-client-address': `10.0.0.${i}` }
    statuses.push((await guesser.send('POST', '/api/auth/sign-in/email', guess, headers)).status)
  }
  expect(statuses.slice(0, 10)).toEqual(Array(10).fill(401))
  expect(statuses.slice(10)).toEqual([429, 429])
})

test('a whole party can join from one address', async () => {
  const people = await Promise.all(
    Array.from({ length: 40 }, async () => {
      const person = server.person()
      await person.becomeGuest()
      return person.cookie
    }),
  )
  expect(people.every((cookie) => cookie.includes('session_token'))).toBe(true)
})
