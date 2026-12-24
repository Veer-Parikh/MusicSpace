'use client'

import { useSearchParams } from 'next/navigation'
import { Stage } from '../stage/Stage.tsx'
import type { LevelChoice } from '../stage/JukeboxView.tsx'
import { VISITOR_ID } from './demo-space.ts'
import { useDemoSpace } from './use-demo-space.ts'

const LEVELS: readonly LevelChoice[] = ['auto', 'full', 'light', 'flat']

/** The stage with demo data, set up from the address: `?level=flat&queue=30&guests=on`. */
export function PrototypeStage() {
  const params = useSearchParams()
  const level = LEVELS.find((choice) => choice === params.get('level')) ?? 'auto'
  const queueLength = Number(params.get('queue') ?? 12)
  const demo = useDemoSpace({ queueLength, guests: params.get('guests') === 'on' })
  return (
    <Stage
      state={demo}
      viewerId={VISITOR_ID}
      actions={{ vote: demo.vote, remove: demo.remove }}
      host={{ skip: demo.skip, playNow: demo.playNow, togglePlay: demo.togglePlay }}
      level={level}
      joinUrl={`https://musicspace.example/j/${demo.space.code}`}
    />
  )
}
