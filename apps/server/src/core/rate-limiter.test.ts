import { expect, test } from 'vitest'
import { RateLimiter } from './rate-limiter.ts'

test('refuses past the limit, keeps people apart, and refills over time', () => {
  let now = 0
  const limiter = new RateLimiter(3, 3000, () => now)
  for (let i = 0; i < 3; i++) limiter.take('asha')
  expect(() => limiter.take('asha')).toThrow('Wait a moment')
  expect(() => limiter.take('rohan')).not.toThrow()
  now = 1000
  expect(() => limiter.take('asha')).not.toThrow()
  expect(() => limiter.take('asha')).toThrow()
})
