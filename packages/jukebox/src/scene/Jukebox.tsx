import type { Entry, Member } from '@musicspace/contracts'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { NeutralToneMapping, PCFShadowMap, type PerspectiveCamera } from 'three'
import {
  cameraDistance,
  FIELD_OF_VIEW,
  layoutWindow,
  Mechanism,
  nextQuality,
  toWorld,
  type QualityState,
  type Rect,
  type SceneLevel,
  type Size,
} from '../logic/index.ts'
import { Cabinet } from './Cabinet.tsx'
import { Carriage } from './Carriage.tsx'
import { Lamps } from './Lamps.tsx'
import { Lighting } from './Lighting.tsx'
import { createChromeMaterial, createEnamelMaterial, createSatinMaterial, PALETTE } from './materials.ts'
import { Pilasters } from './Pilasters.tsx'
import { Rack } from './Rack.tsx'
import { grow } from './shapes.ts'
import { SongLight } from './song-light.ts'
import { Turntable } from './Turntable.tsx'
import { useDisposable } from './use-disposable.ts'

export interface JukeboxProps {
  regions: { stage: Size; screen: Rect; rack: Rect; lamps: Rect; panel: Rect; fluting: Rect }
  queue: readonly Entry[]
  current: Entry | null
  isPlaying: boolean
  members: readonly Member[]
  lastVote: { entryId: string; memberId: string; count: number } | null
  level: SceneLevel
  canStepDown: boolean
  reducedMotion: boolean
  onReady(): void
  onStepDown(): void
  onContextLost(): void
}

/** The cabinet in 3D. It fills its parent and lines up with the page's own measurements. */
export function Jukebox(props: JukeboxProps) {
  const { regions, level, onContextLost } = props
  return (
    <Canvas
      className="jukebox-canvas"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      aria-hidden="true"
      frameloop="demand"
      dpr={level === 'full' ? [1, 2] : 1}
      shadows={level === 'full' ? { type: PCFShadowMap } : false}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping }}
      camera={{ fov: FIELD_OF_VIEW, position: [0, 0, cameraDistance(regions.stage)], near: 1, far: 60 }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (event) => {
          event.preventDefault()
          // Fiber releases detached canvases asynchronously. Only a loss on the
          // current canvas is a hardware failure that warrants a permanent fallback.
          if (gl.domElement.isConnected) onContextLost()
        })
      }}
    >
      <color attach="background" args={[PALETTE.enamel]} />
      <JukeboxScene {...props} />
    </Canvas>
  )
}

export function JukeboxScene(props: JukeboxProps) {
  const { regions, queue, current, isPlaying, members, lastVote, level, reducedMotion } = props
  const { stage } = regions
  const [mechanism] = useState(() => new Mechanism())
  const [light] = useState(() => new SongLight())
  const invalidate = useThree((state) => state.invalidate)
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const distance = cameraDistance(stage)

  const chrome = useDisposable(createChromeMaterial, [])
  const satin = useDisposable(createSatinMaterial, [])
  const enamel = useDisposable(createEnamelMaterial, [])

  const world = useMemo(() => {
    const window = toWorld(regions.rack, stage)
    return {
      outline: { cx: 0, cy: 0, width: stage.width / 100 + 2, height: stage.height / 100 + 2 },
      screen: { rect: toWorld(regions.screen, stage), radius: 0.06 },
      window: { rect: window, radius: 0.12 },
      lamps: { rect: toWorld(regions.lamps, stage), radius: 0.25 },
      panel: { rect: grow(toWorld(regions.panel, stage), 0.14), radius: 0.12 },
      fluting: toWorld(regions.fluting, stage),
      layout: layoutWindow(window),
    }
  }, [regions, stage])

  useLayoutEffect(() => {
    camera.position.set(0, 0, distance)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, distance, invalidate])

  useLayoutEffect(() => {
    mechanism.update({ layout: world.layout, queue, current, isPlaying, reducedMotion })
    invalidate()
  }, [mechanism, world, queue, current, isPlaying, reducedMotion, invalidate])

  const isFirstSong = useRef(true)
  useLayoutEffect(() => {
    light.setSong(current?.colours ?? null, isFirstSong.current)
    isFirstSong.current = false
    invalidate()
  }, [light, current, invalidate])

  useEffect(() => {
    if (lastVote) mechanism.lift(lastVote.entryId)
    invalidate()
  }, [mechanism, lastVote, invalidate])

  useEffect(() => invalidate(), [members, level, invalidate])

  useAnimation(props, mechanism, light)

  return (
    <>
      <Lighting window={world.window.rect} light={light} shadows={level === 'full'} />
      <Cabinet {...world} chrome={chrome} enamel={enamel} satin={satin} />
      <Pilasters stage={stage} light={light} chrome={chrome} />
      <Rack mechanism={mechanism} layout={world.layout} distance={distance} satin={satin} />
      <Turntable mechanism={mechanism} layout={world.layout} reducedMotion={reducedMotion} chrome={chrome} satin={satin} />
      <Carriage mechanism={mechanism} layout={world.layout} window={world.window.rect} chrome={chrome} satin={satin} />
      <Lamps panel={world.lamps.rect} members={members} lastVote={lastVote} reducedMotion={reducedMotion} chrome={chrome} />
    </>
  )
}

/** Moves the machine on each frame, asks for another only while something moves, and watches the frame rate. */
function useAnimation({ canStepDown, reducedMotion, onReady, onStepDown }: JukeboxProps, mechanism: Mechanism, light: SongLight): void {
  const clock = useRef({ frames: 0, seconds: 0, isRunning: false, isReady: false })
  const quality = useRef<QualityState>({ level: 'full', slowSeconds: 0 })

  useFrame(({ invalidate }, dt) => {
    const time = clock.current
    // The first frame after a rest includes the rest itself, which isn't movement.
    const elapsed = time.isRunning || dt > 1 ? dt : Math.min(dt, 1 / 60)
    const turning = mechanism.step(elapsed)
    const blending = light.step(reducedMotion ? 1 : elapsed)
    const isMoving = turning || blending
    if (isMoving) invalidate()

    if (time.isRunning && canStepDown) {
      time.frames += 1
      time.seconds += dt
      if (time.seconds >= 1) {
        quality.current = nextQuality(quality.current, time.frames / time.seconds, time.seconds)
        time.frames = time.seconds = 0
        if (quality.current.level === 'light') onStepDown()
      }
    }
    time.isRunning = isMoving
    if (!time.isReady) {
      time.isReady = true
      onReady()
    }
    // Runs before every part that draws, so each frame shows where things are now.
  }, -1)
}
