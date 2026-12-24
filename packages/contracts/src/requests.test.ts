import { expect, test } from 'vitest'
import { personNameSchema, spaceCodeSchema, spaceNameSchema } from './requests.ts'

test('codes work in any case, with spaces or dashes', () => {
  expect(spaceCodeSchema.parse(' qjw-7up ')).toBe('QJW7UP')
  expect(spaceCodeSchema.safeParse('QJW7U').success).toBe(false)
  expect(spaceCodeSchema.safeParse('QJW70O').success).toBe(false)
})

test('names are trimmed, and may not be empty or too long', () => {
  expect(personNameSchema.parse('  Asha   Rao ')).toBe('Asha Rao')
  expect(personNameSchema.safeParse('   ').success).toBe(false)
  expect(personNameSchema.safeParse('x'.repeat(25)).success).toBe(false)
  expect(spaceNameSchema.safeParse('').success).toBe(false)
})
