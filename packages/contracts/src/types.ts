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
  /** When it finished playing, was skipped or failed. */
  finishedAt: number | null
}

/**
 * - `idle`: no song.
 * - `playing` and `paused`: what the host asked for.
 * - `interrupted`: should be playing, but the speaker is gone, hidden or failing. Resumes by itself.
 */
export type PlaybackState = 'idle' | 'playing' | 'paused' | 'interrupted'

export interface SpaceView {
  code: string
  name: string
  entries: readonly Entry[]
  currentEntryId: string | null
  playback: PlaybackState
  members: readonly Member[]
}

export type SpeakerKind = 'room' | 'personal'

/** Something the host should know about or decide. */
export type Trouble =
  /** The room screen has dropped out. */
  | 'room-lost'
  /** The stage's tab is hidden, so the next song is waiting. */
  | 'stage-hidden'
  /** Three songs failed in a row. Trying one a minute. */
  | 'songs-failing'
  /** YouTube refuses to play anything from this site. */
  | 'player-setup'
  /** The leading screen could not load YouTube's player at all. */
  | 'player-missing'
  /** The queue is left over from an earlier day. Keep it or clear it? */
  | 'old-queue'

/** The official playback position. Sent about every 2 seconds while music plays. */
export interface PlaybackClock {
  entryId: string | null
  state: PlaybackState
  positionSeconds: number
  /** The lead is waiting, for example on an advert. Followers wait too. */
  isStalled: boolean
  lead: { speakerId: string; memberId: string; kind: SpeakerKind } | null
  /** False once a room speaker has been used, until the host carries on without it. */
  isFullyRemote: boolean
  trouble: Trouble | null
}

export interface SpaceSnapshot {
  revision: number
  viewerId: string
  isHost: boolean
  space: SpaceView
  clock: PlaybackClock
}

/** One numbered change to a space. Lists hold whole records, to add or replace by id. */
export interface SpacePatch {
  revision: number
  name?: string
  currentEntryId?: string | null
  playback?: PlaybackState
  entries?: readonly Entry[]
  removedEntryIds?: readonly string[]
  members?: readonly Member[]
  removedMemberIds?: readonly string[]
}

export interface SpaceSummary {
  code: string
  name: string
  /** Whether the person asking can go straight in. */
  isMember: boolean
  isHost: boolean
}

export interface OwnSpace {
  code: string
  name: string
  waitingSongs: number
  lastActiveAt: number
}

/** A song as YouTube describes it. */
export interface Song {
  videoId: string
  title: string
  channel: string
  thumbnailUrl: string
  /** Null when it isn't known, which happens without a YouTube API key. */
  durationSeconds: number | null
  isLive: boolean
}

export interface SearchResponse {
  songs: readonly Song[]
}

export interface AddSongResponse {
  outcome: 'added' | 'voted' | 'already-voted'
  entryId: string
}
