import { expect, test } from 'vitest'
import { formatDuration } from './format-duration.ts'

test.each([
  [0, '0:00'],
  [187, '3:07'],
  [3729, '1:02:09'],
])('%i seconds reads %s', (seconds, expected) => {
  expect(formatDuration(seconds)).toBe(expected)
})
