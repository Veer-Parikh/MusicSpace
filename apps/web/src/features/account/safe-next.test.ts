import { expect, test } from 'vitest'
import { safeNext } from './auth-api.ts'

test.each([
  ['/j/ABCDEF', '/j/ABCDEF'],
  [null, '/spaces'],
  ['https://elsewhere.test', '/spaces'],
  ['//elsewhere.test', '/spaces'],
  ['/\\elsewhere.test', '/spaces'],
  ['/\t/elsewhere.test', '/spaces'],
  ['/\n\\elsewhere.test', '/spaces'],
  ['/.//elsewhere.test', '/spaces'],
  ['/s/ABCDEF?view=stage', '/s/ABCDEF?view=stage'],
  ['javascript:alert(1)', '/spaces'],
])('after signing in, %s leads to %s', (next, page) => {
  expect(safeNext(next)).toBe(page)
})
