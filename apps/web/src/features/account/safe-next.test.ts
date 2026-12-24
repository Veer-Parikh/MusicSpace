import { expect, test } from 'vitest'
import { safeNext } from './auth-api.ts'

test.each([
  ['/j/ABCDEF', '/j/ABCDEF'],
  [null, '/spaces'],
  ['https://elsewhere.test', '/spaces'],
  ['//elsewhere.test', '/spaces'],
  ['/\\elsewhere.test', '/spaces'],
  ['javascript:alert(1)', '/spaces'],
])('after signing in, %s leads to %s', (next, page) => {
  expect(safeNext(next)).toBe(page)
})
