import { expect, test } from 'vitest'
import { SWAP_SECONDS, swapPose } from './swap.ts'

test('a full change carries the old record out and the new one in', () => {
  expect(swapPose(0.65, true).held).toBe('old')
  expect(swapPose(1.1, true)).toMatchObject({ carriage: -1, held: null })
  expect(swapPose(2.4, true)).toMatchObject({ carriage: 1, held: 'new' })
  expect(swapPose(3.6, true)).toEqual({ carriage: 0, grip: 0, held: null, done: true })
})

test('it finishes in under 4 seconds and stays finished', () => {
  expect(SWAP_SECONDS).toBeLessThan(4)
  expect(swapPose(500, true).done).toBe(true)
})

test('the first song of the night skips the return trip', () => {
  expect(swapPose(0, false)).toMatchObject({ carriage: 0, held: null })
  expect(swapPose(2.41, false).done).toBe(true)
})

test.each([true, false])('the carriage never jumps (old record: %s)', (hasOld) => {
  for (let t = 0; t < 3.6; t += 1 / 60) {
    expect(Math.abs(swapPose(t + 1 / 60, hasOld).carriage - swapPose(t, hasOld).carriage)).toBeLessThan(0.12)
  }
})
