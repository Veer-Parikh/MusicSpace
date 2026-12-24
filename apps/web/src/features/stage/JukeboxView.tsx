'use client'

import dynamic from 'next/dynamic'
import { useCallback, useMemo, useState } from 'react'
import type { SpaceState } from '../queue/types.ts'
import { useReducedMotion } from '@/lib/use-media.ts'
import { FlatJukebox } from './FlatJukebox.tsx'
import { Lamps } from './Lamps.tsx'
import { SceneBoundary } from './SceneBoundary.tsx'
import type { Regions } from './use-regions.ts'
import { canUseWebGL } from './webgl.ts'

const Jukebox = dynamic(() => import('@musicspace/jukebox').then((m) => m.Jukebox), { ssr: false })

export type LevelChoice = 'auto' | 'full' | 'light' | 'flat'

interface JukeboxViewProps {
  state: SpaceState
  regions: Regions
  level: LevelChoice
}

/** Picks the 3D scene or the flat drawing, and falls back when the device can't keep up. */
export function JukeboxView({ state, regions, level }: JukeboxViewProps) {
  const reducedMotion = useReducedMotion()
  const [steppedDown, setSteppedDown] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const onStepDown = useCallback(() => setSteppedDown(true), [])
  const onFailed = useCallback(() => setHasFailed(true), [])
  const onReady = useCallback(() => setReady(true), [])

  // The scene builds the cabinet from this, so it must only change when the measurements do.
  const sceneRegions = useMemo(() => regions.rack && { ...regions, rack: regions.rack }, [regions])

  const inScene = level !== 'flat' && sceneRegions !== null && !hasFailed && canUseWebGL()
  const sceneLevel = level === 'light' || (level === 'auto' && steppedDown) ? 'light' : 'full'
  const isPlaying = state.space.playback === 'playing'
  const showFlat = !inScene || !ready

  return (
    <>
      <div className="absolute inset-0" aria-hidden="true" data-testid="jukebox" data-mode={showFlat ? 'flat' : sceneLevel}>
        {showFlat && <FlatJukebox regions={regions} queue={state.queue} current={state.current} isPlaying={isPlaying} />}
        {inScene && sceneRegions && (
          <SceneBoundary onBroken={onFailed}>
            <Jukebox
              regions={sceneRegions}
              queue={state.queue}
              current={state.current}
              isPlaying={isPlaying}
              members={state.space.members}
              lastVote={state.lastVote}
              level={sceneLevel}
              canStepDown={level === 'auto' && !steppedDown}
              reducedMotion={reducedMotion}
              onReady={onReady}
              onStepDown={onStepDown}
              onContextLost={onFailed}
            />
          </SceneBoundary>
        )}
      </div>
      <div
        className="absolute"
        style={{ left: regions.lamps.x, top: regions.lamps.y, width: regions.lamps.width, height: regions.lamps.height }}
      >
        <Lamps members={state.space.members} panelWidth={regions.lamps.width} lastVote={state.lastVote} bulbs={showFlat} />
      </div>
    </>
  )
}
