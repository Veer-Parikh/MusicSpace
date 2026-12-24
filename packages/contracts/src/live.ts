import type { ApiError } from './errors.ts'
import type { SongFailed, SpeakerReport } from './requests.ts'
import type { PlaybackClock, SpacePatch, SpaceSnapshot, SpeakerKind } from './types.ts'

export type Reply<T> = { ok: true; value: T } | { ok: false; error: ApiError }

export type SpaceClosedReason = 'deleted' | 'removed'
export type SpeakerStoppedReason = 'replaced'

/** Sent by the server to everyone in a space. */
export interface ServerEvents {
  'space:patch': (patch: SpacePatch) => void
  'space:clock': (clock: PlaybackClock) => void
  'space:closed': (reason: SpaceClosedReason) => void
  /** To one speaker: another room speaker has taken over. */
  'speaker:stopped': (reason: SpeakerStoppedReason) => void
  /** To the lead: the song has not moved for a minute, so load it again. */
  'speaker:reload': () => void
}

/** Sent by a browser. */
export interface ClientEvents {
  'space:open': (body: { code: string }, reply: (result: Reply<SpaceSnapshot>) => void) => void
  'speaker:start': (body: { kind: SpeakerKind }, reply: (result: Reply<PlaybackClock>) => void) => void
  'speaker:stop': () => void
  'speaker:visibility': (body: { isVisible: boolean }) => void
  'speaker:report': (body: SpeakerReport) => void
  'speaker:ended': (body: { entryId: string }) => void
  'speaker:failed': (body: SongFailed) => void
}
