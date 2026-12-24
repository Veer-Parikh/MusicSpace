import { expect, test } from 'vitest'
import { initialsOf } from './names.ts'

test.each([
  ['Asha Rao', 'AR'],
  ['Prince', 'PR'],
  ['  zoë  ', 'ZO'],
  ['आशा', 'आशा'],
  ['', '?'],
])('initials of %j are %j', (name, expected) => {
  expect(initialsOf(name)).toBe(expected)
})
