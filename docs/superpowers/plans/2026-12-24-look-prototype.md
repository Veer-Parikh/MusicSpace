# Look Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working jukebox stage and phone remote running on sample songs, with no server, so the look and feel can be approved before anything else is built.

**Architecture:** An npm workspace beside the old code. `packages/contracts` holds shared types and queue rules, `packages/jukebox` holds the 3D scene and the maths behind its motion, and `apps/web` holds the pages. Motion is target-driven: each record always springs toward its latest slot, so bursts of events never queue up.

**Tech Stack:** Next.js 16.5, React 19.3, TypeScript 6.0, Tailwind 4.3, three 0.188, React Three Fiber 9.8, drei 10.7, zustand 5.1, Vitest 5.1, Playwright 1.66.

**Spec:** `docs/superpowers/specs/2026-12-24-musicspace-revamp-design.md`. This plan covers step 1 of section 12.

## Global Constraints

- TypeScript in strict mode everywhere. TypeScript stays at 6.0.x and ESLint at 9.x.
- React stays below 19.4, as React Three Fiber requires.
- Colours: enamel `#12383A`, chrome `#C9CED1`, strip paper `#F3EFE2`, strip red `#B3202A`, lamp `#FFC46B`, ink `#1B1A17`. The page background is enamel, not black.
- Not allowed: gradient text, blurred colour blobs, glass cards, purple-to-blue gradients, emoji as icons, rows of three icon cards, invented user numbers or quotes, fake equaliser bars.
- Nothing is drawn over the screen area, including by the 3D scene. On the stage it is at least 480x270 px.
- Titles and thumbnails are shown unaltered. CSS may clip a long title to two lines, but the full text stays available. No case changes.
- The 3D scene never holds information that isn't also in the page as text. The canvas is `aria-hidden`.
- The remote loads under 200 KB of compressed script and no 3D code.
- Every tap target on the remote is at least 44 px.
- No network fetches for 3D assets. Lighting comes from drei `Lightformer` elements, not an `Environment` preset.
- The old `frontend/` and `backend/` folders are not touched.
- All commits go on the local `revamp` branch. Nothing is pushed as part of this plan.

## Review Focus

1. **Titles in Hindi or other scripts, with emoji, or very long:** shown complete and readable, and the strip keeps its shape. (Task 5)
2. **The graphics driver drops the 3D context mid-evening:** the stage switches to the flat version by itself. (Task 8)
3. **Fifty votes in a second:** the rack ends in the right order with no backlog of animation. (Task 8)
4. **The tab is hidden for an hour, then shown:** records are in place at once, not flung about. (Tasks 2 and 8)
5. **An empty queue, or more than 24 songs:** an inviting empty state with the join code, and a full text list beside a full rack. (Tasks 5 and 7)

## File Map

```
package.json, tsconfig.base.json, eslint.config.mjs, vitest.config.ts, playwright.config.ts
packages/contracts/src/   types.ts  queue.ts  names.ts  index.ts
packages/jukebox/src/
  logic/                  regions.ts  motion.ts  swap.ts  quality.ts
  scene/                  Jukebox.tsx  Cabinet.tsx  Rack.tsx  Turntable.tsx  Carriage.tsx  Lamps.tsx  Lighting.tsx  materials.ts  record-geometry.ts
  index.ts
apps/web/src/
  app/                    layout.tsx  globals.css  fonts.ts  page.tsx  prototype/{page,stage/page,remote/page}.tsx
  features/queue/         TitleStrip.tsx  QueueList.tsx
  features/stage/         Stage.tsx  JukeboxView.tsx  FlatJukebox.tsx  use-regions.ts  webgl.ts
  features/remote/        Remote.tsx
  features/demo/          samples.ts  art.ts  demo-space.ts  use-demo-space.ts  DemoControls.tsx
e2e/                      stage.spec.ts  remote.spec.ts  screenshots.spec.ts  measure-stage.mjs
```

`FlatJukebox` lives in the web app, not in `packages/jukebox`, so using it never pulls in three.

---

### Task 1: Workspace, shared types and queue rules

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `eslint.config.mjs`, `vitest.config.ts`, `.gitignore`, `.nvmrc` (`26`)
- Create: `packages/contracts/{package.json,tsconfig.json}`, `packages/contracts/src/{types,queue,names,index}.ts`
- Test: `packages/contracts/src/{queue,names}.test.ts`

**Interfaces:**
- Produces, from `@musicspace/contracts`:

```ts
interface Member { id: string; name: string; colour: string; isHost: boolean; isConnected: boolean }
type EntryStatus = 'waiting' | 'playing' | 'played' | 'skipped' | 'unplayable'
interface Entry {
  id: string; videoId: string; title: string; channel: string; thumbnailUrl: string
  durationSeconds: number | null; colours: readonly [string, string]
  addedBy: string | null; addedAt: number; status: EntryStatus; voterIds: readonly string[]
}
interface SpaceView {
  code: string; name: string; entries: readonly Entry[]; currentEntryId: string | null
  playback: 'playing' | 'paused' | 'idle'; members: readonly Member[]
}
function sortQueue(entries: readonly Entry[]): Entry[]
function toggleVote(entries: readonly Entry[], entryId: string, memberId: string): Entry[]
function addOrVote(entries: readonly Entry[], candidate: Entry, memberId: string): { entries: Entry[]; outcome: 'added' | 'voted' | 'already-voted' }
function initialsOf(name: string): string
```

- [ ] **Step 1: Create the branch and commit the approved documents**

```bash
git switch -c revamp
git add docs && git commit -m "docs: add revamp design and look prototype plan"
```

- [ ] **Step 2: Create the workspace files.** Workspaces are `apps/*` and `packages/*`. Scripts: `dev`, `build`, `typecheck`, `lint`, `test`, `e2e`, `measure:stage`. `vitest.config.ts` lists `packages/*` and `apps/web` as projects. ESLint and Vitest ignore `frontend/` and `backend/`. Packages export their TypeScript source directly. Test tools are jsdom, Testing Library with user-event and jest-dom, `@react-three/test-renderer` and `@axe-core/playwright`.

- [ ] **Step 3: Write the failing tests.** Use a small `entry(overrides)` factory in the test file.

```ts
test('orders by votes, then earliest added, and leaves out songs that are not waiting', () => {
  const q = sortQueue([
    entry({ id: 'late', addedAt: 3, voterIds: ['a'] }), entry({ id: 'none', addedAt: 1 }),
    entry({ id: 'early', addedAt: 2, voterIds: ['b'] }), entry({ id: 'now', status: 'playing' }),
  ])
  expect(q.map((e) => e.id)).toEqual(['early', 'late', 'none'])
})
test('voting twice removes the vote', () => {
  const once = toggleVote([entry({ id: 'x' })], 'x', 'm1')
  expect(once[0]!.voterIds).toEqual(['m1'])
  expect(toggleVote(once, 'x', 'm1')[0]!.voterIds).toEqual([])
})
test('only waiting songs can be voted on', () => {
  expect(toggleVote([entry({ id: 'x', status: 'played' })], 'x', 'm1')[0]!.voterIds).toEqual([])
})
test('adding a song that is already waiting votes for it once', () => {
  const start = [entry({ id: 'x', videoId: 'v' })]
  const first = addOrVote(start, entry({ id: 'y', videoId: 'v' }), 'm1')
  expect(first.outcome).toBe('voted')
  expect(first.entries).toHaveLength(1)
  expect(addOrVote(first.entries, entry({ id: 'z', videoId: 'v' }), 'm1').outcome).toBe('already-voted')
})
test.each([['Asha Rao', 'AR'], ['Prince', 'PR'], ['  zoë  ', 'ZO'], ['आशा', 'आशा'], ['', '?']])(
  'initials of %j are %j', (name, expected) => expect(initialsOf(name)).toBe(expected))
```

- [ ] **Step 4: Run `npm test`.** Expected: FAIL, functions not defined.
- [ ] **Step 5: Implement `queue.ts` and `names.ts`.** All functions return new arrays. `initialsOf` splits with `Intl.Segmenter` by grapheme: first letter of the first two words, or the first two graphemes of a single word, upper-cased.
- [ ] **Step 6: Run `npm test`, `npm run typecheck` and `npm run lint`.** Expected: all pass.
- [ ] **Step 7: Commit:** `feat: add workspace, shared types and queue rules`

---

### Task 2: Regions and motion maths

**Files:**
- Create: `packages/jukebox/{package.json,tsconfig.json}`, `packages/jukebox/src/logic/{regions,motion}.ts`
- Test: `packages/jukebox/src/logic/{regions,motion}.test.ts`

**Interfaces:**
- Produces:

```ts
interface Size { width: number; height: number }
interface Rect extends Size { x: number; y: number }            // CSS px from the stage's top left
interface WorldRect { cx: number; cy: number; width: number; height: number }
const PX_PER_UNIT = 100
const RACK_CAPACITY = 24
const FIELD_OF_VIEW = 28                                         // degrees, vertical
function toWorld(rect: Rect, stage: Size): WorldRect
function cameraDistance(stage: Size): number
function slotX(index: number, rack: WorldRect): number
interface Spring { position: number; velocity: number }
function stepSpring(spring: Spring, target: number, dt: number, stiffness?: number): Spring
function travelLift(remaining: number, slotWidth: number): number
```

The page lays out the stage in CSS, and the scene follows. At `z = 0`, 100 px is exactly 1 unit, so the cabinet opening always matches the screen element.

- [ ] **Step 1: Write the failing tests**

```ts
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
test('a spring settles without overshooting', () => {
  let s = { position: 0, velocity: 0 }; let max = 0
  for (let i = 0; i < 120; i++) { s = stepSpring(s, 1, 1 / 60); max = Math.max(max, s.position) }
  expect(max).toBeLessThanOrEqual(1.0001)
  expect(s.position).toBeCloseTo(1, 2)
})
test('an hour-long gap lands on the target', () => {
  const s = stepSpring({ position: 0, velocity: 50 }, 1, 3600)
  expect(s.position).toBeCloseTo(1, 3); expect(s.velocity).toBeCloseTo(0, 3)
})
test('records lift while they travel and drop as they arrive', () => {
  expect(travelLift(0, 0.5)).toBe(0)
  expect(travelLift(0.5, 0.5)).toBeGreaterThan(0.5)
  expect(travelLift(-6, 0.5)).toBe(travelLift(6, 0.5))
  expect(travelLift(6, 0.5)).toBeLessThanOrEqual(1.1)
})
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement `regions.ts` and `motion.ts`.** `stepSpring` uses the exact critically damped solution, which stays stable for any `dt`. Default `stiffness` is 120.

```ts
const w = Math.sqrt(stiffness), d = spring.position - target
const c = spring.velocity + w * d, e = Math.exp(-w * dt)
return { position: target + (d + c * dt) * e, velocity: (spring.velocity - w * c * dt) * e }
```

`travelLift` is `1.1 * smoothstep(0, slotWidth, |remaining|)`, so records rise, pass over their neighbours and drop in.

- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat(jukebox): add stage regions and motion maths`

---

### Task 3: Song change and quality rules

**Files:**
- Create: `packages/jukebox/src/logic/{swap,quality}.ts`
- Test: `packages/jukebox/src/logic/{swap,quality}.test.ts`

**Interfaces:**
- Produces:

```ts
const SWAP_SECONDS = 3.6
interface SwapPose { carriage: number; grip: number; held: 'old' | 'new' | null; done: boolean }
function swapPose(elapsed: number, hasOld: boolean): SwapPose
type SceneLevel = 'full' | 'light'
interface QualityState { level: SceneLevel; slowSeconds: number }
function nextQuality(state: QualityState, fps: number, dt: number): QualityState
```

`carriage` is `-1` at the played tray, `0` at the turntable and `1` at the slot the new record came from. `grip` runs from 0 (open) to 1 (holding).

| Seconds | Movement | Held |
|---|---|---|
| 0.0 to 0.3 | grip closes at the turntable | none, then old |
| 0.3 to 1.0 | turntable to tray | old |
| 1.0 to 1.2 | grip opens | none |
| 1.2 to 2.1 | tray to slot | none |
| 2.1 to 2.4 | grip closes | none, then new |
| 2.4 to 3.3 | slot to turntable | new |
| 3.3 to 3.6 | grip opens, record seated | none |

With no old record, the sequence starts at the 1.2-second row and takes 2.4 seconds. The carriage then travels from the turntable, where it rests, instead of from the tray.

- [ ] **Step 1: Write the failing tests**

```ts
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
  for (let t = 0; t < 3.6; t += 1 / 60)
    expect(Math.abs(swapPose(t + 1 / 60, hasOld).carriage - swapPose(t, hasOld).carriage)).toBeLessThan(0.12)
})
test('quality drops after 3 slow seconds in a row and never comes back', () => {
  let q: QualityState = { level: 'full', slowSeconds: 0 }
  q = nextQuality(q, 30, 2.9); expect(q.level).toBe('full')
  q = nextQuality(q, 60, 1);   expect(q.slowSeconds).toBe(0)
  q = nextQuality(q, 44, 3);   expect(q.level).toBe('light')
  expect(nextQuality(q, 120, 60).level).toBe('light')
})
test('a gap from a hidden tab does not count as slow', () => {
  expect(nextQuality({ level: 'full', slowSeconds: 0 }, 0.01, 3600).level).toBe('full')
})
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement both files.** Carriage segments use a smoothstep ease. `nextQuality` ignores any sample with `dt` above 5 seconds.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat(jukebox): add song-change timing and quality rules`

---

### Task 4: The demo space

**Files:**
- Create: `apps/web/{package.json,tsconfig.json}`, `apps/web/src/features/demo/{samples,art,demo-space}.ts`
- Test: `apps/web/src/features/demo/demo-space.test.ts`

**Interfaces:**
- Consumes: everything from `@musicspace/contracts`.
- Produces:

```ts
interface VotePulse { entryId: string; memberId: string; count: number }  // count rises by 1 per vote
interface DemoState { space: SpaceView; queue: readonly Entry[]; current: Entry | null; lastVote: VotePulse | null }
interface DemoActions {
  vote(entryId: string, memberId?: string): void      // memberId defaults to VISITOR_ID
  add(sampleId: string, memberId?: string): 'added' | 'voted' | 'already-voted'
  remove(entryId: string): void
  skip(): void; playNow(entryId: string): void; togglePlay(): void
  join(): void; leave(): void
  setQueueLength(length: number): void; burst(votes: number): void
  startGuests(): () => void                           // returns stop
}
type DemoStore = StoreApi<DemoState & DemoActions>    // zustand/vanilla
function createDemoSpace(options?: { seed?: number; queueLength?: number }): DemoStore
const SAMPLES: readonly Sample[]                      // 32 invented songs
const VISITOR_ID = 'visitor'
function sampleArt(sample: Sample): string            // SVG data URI
```

- [ ] **Step 1: Write the failing tests**

```ts
test('starts with a song playing, 12 waiting and 5 people', () => {
  const s = createDemoSpace({ seed: 1 }).getState()
  expect(s.current?.status).toBe('playing'); expect(s.queue).toHaveLength(12); expect(s.space.members).toHaveLength(5)
})
test('skipping plays the top of the queue and marks the old song skipped', () => {
  const store = createDemoSpace({ seed: 1 }); const { queue, current } = store.getState()
  store.getState().skip()
  expect(store.getState().current?.id).toBe(queue[0]!.id)
  expect(store.getState().space.entries.find((e) => e.id === current!.id)?.status).toBe('skipped')
})
test('skipping the last song leaves the space idle', () => {
  const store = createDemoSpace({ seed: 1, queueLength: 0 }); store.getState().skip()
  expect(store.getState().current).toBeNull(); expect(store.getState().space.playback).toBe('idle')
})
test('adding to an idle space starts the song', () => {
  const store = createDemoSpace({ seed: 1, queueLength: 0 }); store.getState().skip()
  store.getState().add(SAMPLES[20]!.id)
  expect(store.getState().current?.title).toBe(SAMPLES[20]!.title)
})
test('play now ends the current song and starts the chosen one', () => {
  const store = createDemoSpace({ seed: 1 }); const chosen = store.getState().queue[4]!
  store.getState().playNow(chosen.id)
  expect(store.getState().current?.id).toBe(chosen.id); expect(store.getState().queue).toHaveLength(11)
})
test('removing a waiting song takes it out of the queue', () => {
  const store = createDemoSpace({ seed: 1 }); const gone = store.getState().queue[2]!
  store.getState().remove(gone.id)
  expect(store.getState().queue.map((e) => e.id)).not.toContain(gone.id)
})
test('a burst of votes leaves the queue correctly ordered', () => {
  const store = createDemoSpace({ seed: 1 }); store.getState().burst(50)
  const { queue, space } = store.getState()
  expect(queue).toEqual(sortQueue(space.entries))
})
test('simulated guests stop when asked', () => {
  vi.useFakeTimers(); const store = createDemoSpace({ seed: 1 })
  const stop = store.getState().startGuests(); vi.advanceTimersByTime(20_000)
  const seen = store.getState().lastVote?.count ?? 0; expect(seen).toBeGreaterThan(0)
  stop(); vi.advanceTimersByTime(60_000); expect(store.getState().lastVote?.count).toBe(seen)
})
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Write the samples.** 32 invented titles and channels, each with two colours and a duration. No real songs or artists. Include one title over 90 characters, one in Hindi, one in Tamil and one containing an emoji. `sampleArt` draws a simple geometric 16:9 sleeve in the sample's two colours.
- [ ] **Step 4: Implement `createDemoSpace`** using the queue rules from `@musicspace/contracts`, not copies of them. Guests act every 2 to 5 seconds: mostly votes, sometimes adds. Randomness comes from the seed.
- [ ] **Step 5: Run `npm test`.** Expected: PASS.
- [ ] **Step 6: Commit:** `feat(web): add demo space with sample songs and simulated guests`

---

### Task 5: Web app, title strips and the flat stage

**Files:**
- Create: `apps/web/{next.config.ts,postcss.config.mjs,next-env.d.ts}`, `apps/web/src/app/{layout.tsx,globals.css,fonts.ts,page.tsx}`, `apps/web/src/app/prototype/stage/page.tsx`
- Create: `apps/web/src/features/queue/{TitleStrip,QueueList}.tsx`, `apps/web/src/features/stage/{Stage,JukeboxView,FlatJukebox}.tsx`, `apps/web/src/features/stage/{use-regions,webgl}.ts`, `apps/web/src/features/demo/use-demo-space.ts`
- Create: `playwright.config.ts`, `e2e/stage.spec.ts`
- Test: `apps/web/src/features/queue/TitleStrip.test.tsx`

**Interfaces:**
- Consumes: `DemoStore` (Task 4), `Rect` and `Size` (Task 2).
- Produces:

```ts
function TitleStrip(props: { entry: Entry; addedByName: string | null; hasVoted: boolean; onVote(): void; onPlayNow?(): void; onRemove?(): void; size: 'stage' | 'remote' }): JSX.Element
function QueueList(props: { queue: readonly Entry[]; members: readonly Member[]; viewerId: string; onVote(entryId: string): void; onPlayNow?(entryId: string): void; canRemove?(entry: Entry): boolean; onRemove?(entryId: string): void; size: 'stage' | 'remote' }): JSX.Element
type LevelChoice = 'auto' | 'full' | 'light' | 'flat'
function Stage(props: { state: DemoState; actions: DemoActions; level: LevelChoice }): JSX.Element
interface Regions { stage: Size; screen: Rect; rack: Rect; lamps: Rect }
function useRegions(): { ref: RefCallback<HTMLElement>; regions: Regions | null }  // reads [data-region] children, follows resizes
function canUseWebGL(): boolean
```

- [ ] **Step 1: Set up the app.** `transpilePackages` lists both workspace packages. `/` redirects to `/prototype/stage` for now. Prototype pages are `noindex`. Fonts come from `next/font/google`: Courier Prime for strips, Barlow Semi Condensed for controls, and Yellowtail and Fugaz One as the two heading candidates. A `?badge=script|slant` parameter switches between the headings. Colours are CSS variables in `globals.css`, named as in the constraints.

- [ ] **Step 2: Write the failing component tests**

```tsx
test('shows the title exactly as given, with the full text available when clipped', () => {
  const title = '  (Official Video) तेरे बिना 🎧 — ' + 'very long '.repeat(12)
  render(<TitleStrip entry={entry({ title })} addedByName="Asha" hasVoted={false} onVote={noop} size="stage" />)
  const node = screen.getByTestId('strip-title')
  expect(node.textContent).toBe(title); expect(node).toHaveAttribute('title', title)
})
test('the vote button says what it does and its state', async () => {
  const onVote = vi.fn()
  render(<TitleStrip entry={entry({ title: 'Night Bus', voterIds: ['a', 'b'] })} addedByName={null} hasVoted onVote={onVote} size="remote" />)
  const button = screen.getByRole('button', { name: 'Vote for Night Bus, 2 votes' })
  expect(button).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(button); expect(onVote).toHaveBeenCalledOnce()
})
```

- [ ] **Step 3: Write the failing browser tests** in `e2e/stage.spec.ts`, against `/prototype/stage?level=flat`:
  - `stage shows the code, the current song and the queue in order`
  - `voting for the second song moves it to the top`, with sample data set so one vote is enough
  - `an empty space fills the main area with the join code`, using `?queue=0` and a skip
  - `the queue lists all 30 songs when the rack is full`, using `?queue=30`
  - `the screen area is at least 480x270 at 1024x768 and at 1920x1080`
  - `below 1024 px there is no rack`, at 900x700
  - `the host can skip, pause, play a song now and remove a song using only the keyboard`
  - `no serious accessibility problems`, using axe

- [ ] **Step 4: Run `npm test` and `npm run e2e`.** Playwright builds and starts the production app itself. Expected: FAIL. The first `e2e` run needs `npx playwright install chromium`.

- [ ] **Step 5: Build `TitleStrip` and `QueueList`.** A strip is strip-paper coloured with strip-red rules above and below the channel line, like a typed jukebox card. Titles clip to two lines, and system fonts cover scripts that Courier Prime lacks. Vote counts roll like a mechanical counter. Reordering animates with a CSS transform and is instant under reduced motion.

- [ ] **Step 6: Build `Stage`, `useRegions` and `FlatJukebox`** to the layout in spec section 5.1. The screen area shows the current song's title strip, with its artwork beside it. `FlatJukebox` is a finished 2D drawing in SVG and CSS: a rack of record edges in artwork colours, a turntable and lamps. For now `JukeboxView` always shows it. The stage is the host's view, so it has skip and pause, and each strip offers play now and remove. The QR code comes from the `qrcode` package and points to `/prototype/remote`.

- [ ] **Step 7: Run `npm test`, `npm run e2e`, `npm run build` and `npm run lint`.** Expected: all pass.
- [ ] **Step 8: Commit:** `feat(web): add title strips and the flat stage`

---

### Task 6: The remote

**Files:**
- Create: `apps/web/src/features/remote/Remote.tsx`, `apps/web/src/app/prototype/remote/page.tsx`, `e2e/remote.spec.ts`
- Modify: `eslint.config.mjs`

**Interfaces:**
- Consumes: `QueueList` (Task 5), `DemoState`, `DemoActions`, `SAMPLES`, `VISITOR_ID` (Task 4).
- Produces: `function Remote(props: { state: DemoState; actions: DemoActions }): JSX.Element`

- [ ] **Step 1: Write the failing browser tests** at 390x844, run against a production build:

```ts
test('stays under 200 KB of compressed script with no 3D code', async ({ page }) => {
  const scripts: Buffer[] = []
  page.on('response', async (r) => { if (r.request().resourceType() === 'script') scripts.push(await r.body()) })
  await page.goto('/prototype/remote'); await page.waitForLoadState('networkidle')
  expect(scripts.reduce((sum, body) => sum + gzipSync(body).length, 0)).toBeLessThan(200_000)
  expect(scripts.some((body) => body.includes('WebGLRenderer'))).toBe(false)
})
test('every control is at least 44 px', async ({ page }) => {
  await page.goto('/prototype/remote')
  for (const control of await page.locator('button, a, input').all()) {
    const box = await control.boundingBox()
    if (box) { expect(box.height).toBeGreaterThanOrEqual(44); expect(box.width).toBeGreaterThanOrEqual(44) }
  }
})
```

Also: `searching samples and adding one puts it in Queue and Mine`, `adding a waiting song again says it is already queued`, `Played lists a skipped song with a button to add it again`, `nothing scrolls sideways at 320 px`, and an axe check.

- [ ] **Step 2: Run `npm run e2e -- remote`.** Expected: FAIL.
- [ ] **Step 3: Build `Remote`** to spec section 5.2: space name, people count, now playing, a search box over the samples, and the Queue, Mine and Played tabs. The tab bar sits at the bottom within thumb reach. This is a guest's view, so there is no skip or play now, and only their own songs can be removed. A vote calls `navigator.vibrate(10)` where it exists.
- [ ] **Step 4: Add an ESLint `no-restricted-imports` rule** that stops `features/remote` and `features/queue` importing `@musicspace/jukebox`, `three` or `@react-three/*`.
- [ ] **Step 5: Run `npm run e2e` and `npm run lint`.** Expected: PASS.
- [ ] **Step 6: Commit:** `feat(web): add the phone remote`

---

### Task 7: The jukebox scene, standing still

**Files:**
- Create: every file in `packages/jukebox/src/scene/`, `packages/jukebox/src/index.ts`
- Modify: `apps/web/src/features/stage/JukeboxView.tsx`
- Test: `packages/jukebox/src/scene/Jukebox.test.tsx`, additions to `e2e/stage.spec.ts`

**Interfaces:**
- Consumes: Tasks 2 and 3, and `Entry` and `Member` from Task 1.
- Produces, from `@musicspace/jukebox`:

```ts
interface JukeboxProps {
  regions: { stage: Size; screen: Rect; rack: Rect; lamps: Rect }
  queue: readonly Entry[]; current: Entry | null; isPlaying: boolean
  members: readonly Member[]
  lastVote: { entryId: string; memberId: string; count: number } | null
  level: SceneLevel; canStepDown: boolean; reducedMotion: boolean
  onStepDown(): void; onContextLost(): void
}
function Jukebox(props: JukeboxProps): JSX.Element
```

- [ ] **Step 1: Write the failing scene tests** with `@react-three/test-renderer`:
  - `draws one record per waiting song, up to 24`: queues of 0, 5 and 30 give instance counts of 0, 5 and 24
  - `records sit at slotX for their place in the queue`
  - `record labels use the first of the song's two colours`
  - `the cabinet opening matches the screen region`: the bezel's inner edge equals `toWorld(screen, stage)` within 0.01
  - `lights one lamp per connected member`

- [ ] **Step 2: Write the failing browser tests** at `?level=full`: `the canvas is hidden from screen readers and ignores the pointer`, `the screen element is above the canvas` using `document.elementFromPoint` at its centre and all four corners, and `without WebGL the flat jukebox appears`, with `getContext` stubbed to return `null` for `webgl2`.

- [ ] **Step 3: Run both suites.** Expected: FAIL.

- [ ] **Step 4: Build the scene.**
  - The camera is fixed at `cameraDistance(stage)` with `FIELD_OF_VIEW`, looking straight on.
  - Records are 7-inch proportions with a large centre hole, turned from a profile with `LatheGeometry`. Discs and labels are two `InstancedMesh`es. Records stand on edge, turned about 62 degrees so their labels show.
  - Vinyl has concentric grooves from a generated canvas texture. Chrome is fully metallic with low roughness. Enamel has a clear coat.
  - Lighting is an `Environment` with `Lightformer` strips rendered once (`frames={1}`), one warm shadow-casting key light, and two dim fill lights tinted with the current song's colours. No bloom or glow effects.
  - The cabinet has real depth and rounded chrome trim around the screen opening, the rack window and the lamp panel.
  - Aim for under 150 draw calls at Full.

- [ ] **Step 5: Connect `JukeboxView`.** It loads `Jukebox` with `next/dynamic` and `ssr: false`. It picks the scene when `canUseWebGL()` is true and the choice isn't `flat`, and `FlatJukebox` otherwise. The flat version shows while the scene loads.

- [ ] **Step 6: Run `npm test`, `npm run e2e` and `npm run build`.** Expected: PASS, with the remote's script size unchanged.
- [ ] **Step 7: Look at it.** Capture 1920x1080 and 1366x768 at Full. Fix anything on the Task 9 checklist that is already wrong.
- [ ] **Step 8: Commit:** `feat(jukebox): add the jukebox scene`

---

### Task 8: Movement

**Files:**
- Modify: `packages/jukebox/src/scene/{Rack,Carriage,Turntable,Lamps,Lighting,Jukebox}.tsx`, `apps/web/src/features/stage/JukeboxView.tsx`
- Test: `packages/jukebox/src/scene/movement.test.tsx`, additions to `e2e/stage.spec.ts`

**Interfaces:**
- Consumes: `stepSpring`, `travelLift`, `slotX` (Task 2), `swapPose`, `nextQuality` (Task 3), `JukeboxProps` (Task 7).
- Produces: no new exports.

- [ ] **Step 1: Write the failing scene tests**, driving frames with `advanceFrames`:
  - `a record moving up two slots rises over its neighbours and ends in its slot`
  - `after 50 reorders in one second, every record is in its final slot within 1.5 seconds`
  - `a one-hour frame gap leaves every record in place`
  - `a vote lifts that record and flashes the voter's lamp`
  - `a new record drops in from above the end of the rack`
  - `skipping again halfway through a change restarts it for the newest song and leaves no record behind`
  - `play now takes the record from its own slot, not the first`
  - `the turntable turns only while playing`
  - `with reduced motion, records are in their new slots on the next frame, nothing spins and the carriage stays put`

- [ ] **Step 2: Write the failing browser test:** `losing the 3D context switches to the flat jukebox and keeps the queue`, triggered through the `WEBGL_lose_context` extension.
- [ ] **Step 3: Run both suites.** Expected: FAIL.
- [ ] **Step 4: Implement the movement.** All per-frame work mutates refs inside `useFrame`, never React state. Records are tracked by entry id, so they keep their identity when the order changes. Colours blend over 2 seconds. Under reduced motion, records and lights cross-fade over 200 ms.
- [ ] **Step 5: Implement stepping down.** `Jukebox` feeds `nextQuality` with a one-second average and calls `onStepDown` once when `canStepDown` is true. `JukeboxView` remembers the lower level for the session. Light turns off shadows and caps the pixel ratio at 1. Full caps it at 2.
- [ ] **Step 6: Run `npm test` and `npm run e2e`.** Expected: PASS.
- [ ] **Step 7: Commit:** `feat(jukebox): bring the jukebox to life`

---

### Task 9: Review page, checks and your approval

**Files:**
- Create: `apps/web/src/app/prototype/page.tsx`, `apps/web/src/features/demo/DemoControls.tsx`, `e2e/{screenshots.spec.ts,measure-stage.mjs}`, `docs/prototype-review.md`
- Modify: `apps/web/src/app/page.tsx` (redirect to `/prototype`)

**Interfaces:**
- Consumes: `Stage`, `Remote`, `createDemoSpace`, `DemoActions`.

- [ ] **Step 1: Write the failing browser test:** `voting on the remote moves the song on the stage`, on `/prototype`.
- [ ] **Step 2: Build `/prototype`.** The stage fills the page with the remote beside it in a phone-sized frame. Both use one demo space. `DemoControls` sits outside the design and has: skip, pause, person joins, person leaves, 50 votes at once, queue length (0, 1, 12, 30), level, reduced motion, heading style, and simulated guests on or off.
- [ ] **Step 3: Run `npm run e2e`.** Expected: PASS.
- [ ] **Step 4: Measure speed.** `npm run measure:stage` opens a visible Chromium window at 1920x1080 and Full, runs guests and one skip for 20 seconds, and prints average and lowest frame rate and draw calls. Target: 60 average, with no 3-second stretch under 45. A headless browser has no real graphics card, so its numbers don't count.
- [ ] **Step 5: Capture screenshots** of the stage at Full, Light and Flat at 1920x1080 and 1366x768, of an empty stage, of a song change halfway through, and of the remote at 390x844.
- [ ] **Step 6: Judge the screenshots against this list and fix what fails:**
  - It reads as a jukebox within two seconds, without a caption.
  - Metal looks like metal and vinyl like vinyl: clear highlights, no flat grey plastic.
  - The next song is obvious from the rack alone.
  - Strips are readable from three metres on a 1080p screen.
  - The video area is the brightest calm area, and nothing competes with it.
  - Nothing on the "not allowed" list appears anywhere.
  - Flat looks finished, not like an error state.
- [ ] **Step 7: Write `docs/prototype-review.md`:** how to run it, what to try, the measured numbers, and anything that missed its target.
- [ ] **Step 8: Run every check:** `npm run typecheck`, `lint`, `test`, `build` and `e2e`. Expected: all pass.
- [ ] **Step 9: Commit:** `feat(web): add the prototype review page`
- [ ] **Step 10: Stop.** Show the prototype and ask for approval of the look, including which heading style to keep. Step 2 of the design doesn't start without that approval.

---

## Not in this plan

Real YouTube video, search, accounts, live updates between devices, the landing page, keeping the screen awake, and the limits on guests' songs. They belong to later steps, each with its own plan.
