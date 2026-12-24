import { expect, test } from 'vitest'
import { lampCapacity, layoutWindow } from './window.ts'

test.each([
  { cx: 0, cy: 0, width: 13, height: 2.6 },
  { cx: -2, cy: -3, width: 6, height: 1.7 },
])('everything on show fits inside the window ($width x $height)', (window) => {
  const { radius, turntableX, slots } = layoutWindow(window)
  const left = window.cx - window.width / 2
  const right = window.cx + window.width / 2
  expect(turntableX - radius).toBeGreaterThan(left)
  expect(slots.cx - slots.width / 2).toBeGreaterThan(turntableX + radius)
  expect(slots.cx + slots.width / 2).toBeLessThan(right)
  expect(radius * 2).toBeLessThan(window.height)
})

test('the tray is out of sight', () => {
  const window = { cx: 0, cy: 0, width: 13, height: 2.6 }
  const { trayX, radius } = layoutWindow(window)
  expect(trayX + radius).toBeLessThan(-6.5)
})

test('only whole lamps are shown', () => {
  expect(lampCapacity(520)).toBe(10)
  expect(lampCapacity(30)).toBe(0)
})
