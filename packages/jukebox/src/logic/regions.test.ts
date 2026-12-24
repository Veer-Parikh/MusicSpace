import { expect, test } from 'vitest'
import { cameraDistance, FIELD_OF_VIEW, RACK_CAPACITY, slotX, toWorld } from './regions.ts'

const stage = { width: 1920, height: 1080 }

test('the stage centre is the world origin and y points up', () => {
  expect(toWorld({ x: 860, y: 440, width: 200, height: 200 }, stage)).toEqual({ cx: 0, cy: 0, width: 2, height: 2 })
  expect(toWorld({ x: 0, y: 0, width: 200, height: 100 }, stage)).toEqual({ cx: -8.6, cy: 4.9, width: 2, height: 1 })
})

test('the camera sees exactly the stage height at z = 0', () => {
  const visible = 2 * cameraDistance(stage) * Math.tan((FIELD_OF_VIEW * Math.PI) / 360)
  expect(visible).toBeCloseTo(10.8, 5)
})

test('slots run left to right inside the rack, evenly spaced', () => {
  const rack = { cx: 1, cy: 0, width: 12, height: 2 }
  const xs = Array.from({ length: RACK_CAPACITY }, (_, i) => slotX(i, rack))
  expect(xs[0]).toBeCloseTo(-4.75, 5)
  expect(xs[23]).toBeCloseTo(6.75, 5)
})
