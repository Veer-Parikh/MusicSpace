import type { PlaybackState, SpeakerKind } from './types.ts'

export interface Speaker {
  id: string
  memberId: string
  isHost: boolean
  kind: SpeakerKind
  /** When it started, in milliseconds. */
  since: number
}

/**
 * Which speaker everyone else follows. A room speaker always wins. Without one,
 * a personal speaker leads only when the group is fully remote, so a friend
 * elsewhere never plays through the queue while the room is silent.
 */
export function chooseLead<T extends Speaker>(speakers: readonly T[], isFullyRemote: boolean): T | null {
  const room = speakers.filter((s) => s.kind === 'room').sort((a, b) => b.since - a.since)[0]
  if (room) return room
  if (!isFullyRemote) return null
  return speakers.toSorted((a, b) => Number(b.isHost) - Number(a.isHost) || a.since - b.since)[0] ?? null
}

/** Where the song is now, given the last known position and when it was known. */
export function positionAt(
  known: { positionSeconds: number; at: number; state: PlaybackState; isStalled?: boolean },
  now: number,
): number {
  if (known.state !== 'playing' || known.isStalled) return known.positionSeconds
  return known.positionSeconds + Math.max(0, now - known.at) / 1000
}

const EARLY_END_SECONDS = 5

/** Whether a song could really have finished. An unknown length is trusted. */
export function couldHaveEnded(positionSeconds: number, durationSeconds: number | null): boolean {
  return durationSeconds === null || positionSeconds >= durationSeconds - EARLY_END_SECONDS
}

export const FOLLOW_TOLERANCE_SECONDS = 1

/** How long everyone waits for a lead that has dropped out. Its own player carries on for as long. */
export const LEAD_GRACE_MS = 10_000

/** YouTube's "can't play this video" errors. 153 is a fault in our own setup instead. */
export const UNPLAYABLE_CODES: ReadonlySet<number> = new Set([2, 5, 100, 101, 150])
export const SETUP_FAULT_CODE = 153
/** Our own: YouTube’s player never arrived on this screen, so nothing is known about the song. */
export const PLAYER_MISSING_CODE = -1
