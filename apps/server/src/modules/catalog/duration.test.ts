import { expect, test } from 'vitest'
import { parseDuration } from './duration.ts'

test.each([
  ['PT3M7S', 187],
  ['PT1H2M', 3720],
  ['P1DT1S', 86401],
  ['PT45S', 45],
  ['P0D', null],
  ['three minutes', null],
  [undefined, null],
])('%s is %s seconds', (text, seconds) => {
  expect(parseDuration(text)).toBe(seconds)
})
