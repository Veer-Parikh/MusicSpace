export interface Member {
  id: string
  name: string
  /** Lamp and avatar colour, as a hex string. */
  colour: string
  isHost: boolean
  isConnected: boolean
}

export type EntryStatus = 'waiting' | 'playing' | 'played' | 'skipped' | 'unplayable'

/** One song in one space's queue. Titles are always exactly as YouTube gives them. */
export interface Entry {
  id: string
  videoId: string
  title: string
  channel: string
  thumbnailUrl: string
  durationSeconds: number | null
  /** Two colours taken from the artwork. */
  colours: readonly [string, string]
  /** Member id, or null once that person's record is gone. */
  addedBy: string | null
  addedAt: number
  status: EntryStatus
  voterIds: readonly string[]
}

export type PlaybackState = 'playing' | 'paused' | 'idle'

export interface SpaceView {
  code: string
  name: string
  entries: readonly Entry[]
  currentEntryId: string | null
  playback: PlaybackState
  members: readonly Member[]
}
