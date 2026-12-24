import { expect, test } from 'vitest'
import { nextQuality, type QualityState } from './quality.ts'

test('quality drops after 3 slow seconds in a row and never comes back', () => {
  let quality: QualityState = { level: 'full', slowSeconds: 0 }
  quality = nextQuality(quality, 30, 2.9)
  expect(quality.level).toBe('full')
  quality = nextQuality(quality, 60, 1)
  expect(quality.slowSeconds).toBe(0)
  quality = nextQuality(quality, 44, 3)
  expect(quality.level).toBe('light')
  expect(nextQuality(quality, 120, 60).level).toBe('light')
})

test('a gap from a hidden tab does not count as slow', () => {
  expect(nextQuality({ level: 'full', slowSeconds: 0 }, 0.01, 3600).level).toBe('full')
})
