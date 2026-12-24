'use client'

import { listPlayed } from '../queue/list-played.ts'
import type { SpaceState } from '../queue/types.ts'
import { Remote } from '../remote/Remote.tsx'
import { VISITOR_ID, type DemoActions } from './demo-space.ts'
import { DemoSearch } from './DemoSearch.tsx'

/** The phone remote, connected to a demo space. */
export function DemoRemote({ demo }: { demo: SpaceState & DemoActions }) {
  return (
    <Remote
      state={demo}
      viewerId={VISITOR_ID}
      actions={{ vote: demo.vote, remove: demo.remove, addAgain: (entry) => void demo.add(entry.videoId) }}
      search={<DemoSearch onAdd={demo.add} />}
      played={listPlayed(demo.space.entries)}
    />
  )
}
