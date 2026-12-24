import type { Rect } from '@musicspace/jukebox/logic'
import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { createDemoSpace } from '../demo/demo-space.ts'
import { JukeboxView } from './JukeboxView.tsx'

const drawn = vi.hoisted(() => ({ isBroken: false, regions: [] as unknown[] }))
vi.mock('./webgl.ts', () => ({ canUseWebGL: () => true }))
vi.mock('@musicspace/jukebox', () => ({
  Jukebox: ({ regions, onReady }: { regions: unknown; onReady(): void }) => {
    if (drawn.isBroken) throw new Error('The graphics driver gave up')
    drawn.regions.push(regions)
    queueMicrotask(onReady)
    return <p>In 3D</p>
  },
}))
afterEach(() => {
  drawn.isBroken = false
  drawn.regions = []
  vi.restoreAllMocks()
})

const rect: Rect = { x: 0, y: 0, width: 100, height: 50 }
const regions = { stage: { width: 1000, height: 600 }, screen: rect, rack: rect, lamps: rect, panel: rect, fluting: rect }

test('when the 3D scene breaks, the drawing takes its place and the page carries on', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  drawn.isBroken = true
  render(<JukeboxView state={createDemoSpace().getState()} regions={regions} level="full" />)
  await waitFor(() => expect(screen.getByTestId('jukebox')).toHaveAttribute('data-mode', 'flat'))
  expect(screen.getByTestId('flat-jukebox')).toBeInTheDocument()
})

test('the scene is not built again when only the songs change', async () => {
  const demo = createDemoSpace()
  const view = () => <JukeboxView state={demo.getState()} regions={regions} level="full" />
  const { rerender } = render(view())
  await screen.findByText('In 3D')
  demo.getState().vote(demo.getState().queue[1]!.id)
  rerender(view())
  expect(drawn.regions.length).toBeGreaterThan(1)
  expect(new Set(drawn.regions).size).toBe(1)
})
