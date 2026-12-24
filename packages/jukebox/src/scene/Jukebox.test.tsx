import type { Entry, Member } from '@musicspace/contracts'
import ReactThreeTestRenderer from '@react-three/test-renderer'
import { Color, Matrix4, Vector3, type InstancedMesh, type Mesh, type Object3D } from 'three'
import { beforeEach, expect, test, vi } from 'vitest'
import { layoutWindow, restPose, slotX, toWorld } from '../logic/index.ts'
import { JukeboxScene, type JukeboxProps } from './Jukebox.tsx'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

// The studio lighting needs a real graphics card. Everything else here doesn't.
vi.mock('./Lighting.tsx', () => ({ Lighting: () => null }))

const entry = (i: number): Entry => ({
  id: `e${i}`,
  videoId: `v${i}`,
  title: `Song ${i}`,
  channel: 'Channel',
  thumbnailUrl: '',
  durationSeconds: 200,
  colours: ['#d9482b', '#f2c14e'],
  addedBy: null,
  addedAt: i,
  status: 'waiting',
  voterIds: [],
  finishedAt: null,
})
const member = (i: number, isConnected = true): Member => ({ id: `m${i}`, name: `Person ${i}`, colour: '#ffc46b', isHost: false, isConnected })

const regions: JukeboxProps['regions'] = {
  stage: { width: 1920, height: 1080 },
  screen: { x: 68, y: 135, width: 938, height: 528 },
  rack: { x: 68, y: 694, width: 1188, height: 270 },
  lamps: { x: 68, y: 994, width: 1188, height: 50 },
  panel: { x: 1314, y: 152, width: 538, height: 892 },
  fluting: { x: 370, y: 46, width: 886, height: 34 },
}
const layout = layoutWindow(toWorld(regions.rack, regions.stage))
let props: JukeboxProps

beforeEach(() => {
  props = {
    regions,
    queue: [1, 2, 3].map(entry),
    current: entry(0),
    isPlaying: false,
    members: [member(1), member(2), member(3, false)],
    lastVote: null,
    level: 'full',
    canStepDown: false,
    reducedMotion: false,
    onReady: vi.fn(),
    onStepDown: vi.fn(),
    onContextLost: vi.fn(),
  }
})

const draw = async (changes: Partial<JukeboxProps> = {}) => {
  const renderer = await ReactThreeTestRenderer.create(<JukeboxScene {...props} {...changes} />)
  // The helper runs every frame of one part before the next part, so step one frame at a time.
  const run = async (frames: number, dt = 1 / 60) => {
    for (let i = 0; i < frames; i++) await renderer.advanceFrames(1, dt)
  }
  await run(2)
  const named = <T extends Object3D>(name: string) => renderer.scene.findByProps({ name }).instance as unknown as T
  return { renderer, named, run }
}
const placeOf = (mesh: InstancedMesh, index: number) => {
  const matrix = new Matrix4()
  mesh.getMatrixAt(index, matrix)
  return new Vector3().setFromMatrixPosition(matrix)
}

test.each([
  [0, 0],
  [5, 5],
  [30, 24],
])('%i waiting songs draw %i records, plus the one playing', async (waiting, drawn) => {
  const { named } = await draw({ queue: Array.from({ length: waiting }, (_, i) => entry(i + 1)) })
  expect(named<InstancedMesh>('records').count).toBe(drawn + 1)
})

test('records stand at the slot for their place in the queue', async () => {
  const { named } = await draw({ current: null })
  const records = named<InstancedMesh>('records')
  expect(placeOf(records, 0).x).toBeCloseTo(restPose(0, layout).x, 3)
  expect(placeOf(records, 2).x).toBeCloseTo(slotX(2, layout.slots), 3)
})

test("labels carry the first of the song's two colours", async () => {
  const { named } = await draw()
  const colour = new Color()
  named<InstancedMesh>('labels').getColorAt(0, colour)
  expect(`#${colour.getHexString()}`).toBe('#d9482b')
})

test('the opening for the video matches the page to within a pixel', async () => {
  const { named } = await draw()
  const screen = toWorld(regions.screen, regions.stage)
  const position = named<Mesh>('screen-trim').geometry.getAttribute('position')
  let [left, right] = [-Infinity, Infinity]
  for (let i = 0; i < position.count; i++) {
    const [x, y] = [position.getX(i), position.getY(i)]
    if (Math.abs(y - screen.cy) > screen.height / 2 - 0.05) continue
    if (x < screen.cx) left = Math.max(left, x)
    else right = Math.min(right, x)
  }
  expect(left).toBeCloseTo(screen.cx - screen.width / 2, 2)
  expect(right).toBeCloseTo(screen.cx + screen.width / 2, 2)
})

test('one lamp is lit for each person who is here', async () => {
  const { named, run } = await draw({ reducedMotion: true })
  await run(5)
  const bulbs = named<InstancedMesh>('bulbs')
  const colour = new Color()
  const lit = Array.from({ length: bulbs.count }, (_, i) => {
    bulbs.getColorAt(i, colour)
    return colour.r > 0.5
  })
  expect(lit.filter(Boolean)).toHaveLength(2)
})

test('a vote lifts the record it was for', async () => {
  const { renderer, named, run } = await draw({ current: null })
  await renderer.update(<JukeboxScene {...props} current={null} lastVote={{ entryId: 'e2', memberId: 'm1', count: 1 }} />)
  await run(6)
  const records = named<InstancedMesh>('records')
  expect(placeOf(records, 1).y).toBeGreaterThan(placeOf(records, 0).y + 0.1)
})

test('it says when the first frame is up, so the flat version can step aside', async () => {
  await draw()
  expect(props.onReady).toHaveBeenCalledTimes(1)
})

test('after an hour with the tab hidden, the first frame already shows the final order', async () => {
  const { renderer, named, run } = await draw({ current: null })
  await renderer.update(<JukeboxScene {...props} current={null} queue={[3, 2, 1].map(entry)} />)
  await run(1, 3600)
  const records = named<InstancedMesh>('records')
  const places = [0, 1, 2].map((i) => placeOf(records, i).x).sort((a, b) => a - b)
  expect(places[0]).toBeCloseTo(restPose(0, layout).x, 3)
  expect(places[2]).toBeCloseTo(slotX(2, layout.slots), 3)
  // Record e3 was last and is now next.
  expect(placeOf(records, 2).x).toBeCloseTo(restPose(0, layout).x, 3)
})
