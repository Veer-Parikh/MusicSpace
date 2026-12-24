import { expect, test } from 'vitest'
import { stepSpring, travelLift } from './motion.ts'

test('a spring settles without overshooting', () => {
  let spring = { position: 0, velocity: 0 }
  let highest = 0
  for (let i = 0; i < 120; i++) {
    spring = stepSpring(spring, 1, 1 / 60)
    highest = Math.max(highest, spring.position)
  }
  expect(highest).toBeLessThanOrEqual(1.0001)
  expect(spring.position).toBeCloseTo(1, 2)
})

test('an hour-long gap lands on the target', () => {
  const spring = stepSpring({ position: 0, velocity: 50 }, 1, 3600)
  expect(spring.position).toBeCloseTo(1, 3)
  expect(spring.velocity).toBeCloseTo(0, 3)
})

test('records lift while they travel and drop as they arrive', () => {
  expect(travelLift(0, 0.5)).toBe(0)
  expect(travelLift(0.5, 0.5)).toBeGreaterThan(0.5)
  expect(travelLift(-6, 0.5)).toBe(travelLift(6, 0.5))
  expect(travelLift(6, 0.5)).toBeLessThanOrEqual(1.1)
})
