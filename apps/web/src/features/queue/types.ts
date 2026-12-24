import type { Entry, SpaceView } from '@musicspace/contracts'

export interface VotePulse {
  entryId: string
  memberId: string
  /** Rises by one with every vote, so two votes in a row are still two events. */
  count: number
}

/** What every view of a space needs, whether it comes from the server or the demo. */
export interface SpaceState {
  space: SpaceView
  queue: readonly Entry[]
  current: Entry | null
  lastVote: VotePulse | null
}

export interface QueueActions {
  vote(entryId: string): void
  remove(entryId: string): void
}

export interface HostActions {
  skip(): void
  playNow(entryId: string): void
  togglePlay(): void
}
