import { chooseLead, LEAD_GRACE_MS, positionAt, type PlaybackClock, type PlaybackState, type Speaker, type Trouble } from '@musicspace/contracts'
import type { Space } from '../../generated/prisma/client.ts'

export interface LiveSpeaker extends Speaker {
  /** Tells a page that has reconnected from a second screen. */
  screenId: string
  isVisible: boolean
  /** When it last said where it was. */
  heardAt: number
}

interface KnownPosition {
  entryId: string | null
  state: PlaybackState
  positionSeconds: number
  at: number
  isStalled: boolean
}

/** Even a connection found dead late gets a moment to come back. */
export const SHORTEST_GRACE_MS = 3_000
export const FAILURES_BEFORE_SLOWING = 3

/** The speakers in one space and where its song is. Kept in memory while anyone is a speaker. */
export class Room {
  readonly speakers = new Map<string, LiveSpeaker>()
  lead: LiveSpeaker | null = null
  /** The lead dropped out a moment ago and may be back. */
  grace: { memberId: string; until: number } | null = null
  known: KnownPosition
  /** When the song last moved forward. */
  progressAt: number
  hasReloaded = false
  /** The screen on which this song got under way. A hidden player may finish a song, but not begin one. */
  begunOn: string | null = null
  failures = 0
  /** After several failures in a row: when to try the next song. */
  retryAt: number | null = null
  /** The player itself is at fault, not the song. */
  playerTrouble: 'player-setup' | 'player-missing' | null = null
  /** Where the song was when the lead dropped out, to go back to if nobody carries it on. */
  leftAtSeconds: number | null = null
  savedAt = 0
  isFullyRemote: boolean
  isOldQueue: boolean

  constructor(space: Space, now: number) {
    this.known = fromRow(space)
    this.isFullyRemote = space.isFullyRemote
    this.isOldQueue = space.isOldQueue
    this.progressAt = now
  }

  positionNow(now: number): number {
    return positionAt(this.known, now)
  }

  /** The lead has dropped out. Its player and everyone else's carry on for a moment, in case it is back soon. */
  loseLead(lead: LiveSpeaker, now: number): void {
    this.lead = null
    this.grace = { memberId: lead.memberId, until: Math.max(lead.heardAt + LEAD_GRACE_MS, now + SHORTEST_GRACE_MS) }
    this.leftAtSeconds = this.positionNow(now)
  }

  /** The speaker to follow now. While the last lead may come back, only that person or a room speaker will do. */
  pickLead(isFullyRemote: boolean, now: number): LiveSpeaker | null {
    const best = chooseLead([...this.speakers.values()], isFullyRemote)
    if (this.grace && now < this.grace.until) {
      const { memberId } = this.grace
      const returned = best?.kind === 'room' ? best : [...this.speakers.values()].find((s) => s.memberId === memberId && (s.kind === 'room' || isFullyRemote))
      if (!returned) return null
      this.grace = null
      return returned
    }
    this.grace = null
    return best
  }

  /** A screen makes a new player whenever it starts or reloads, and that one has to begin the song again. */
  expectNewPlayer(screenId: string): void {
    if (this.begunOn === screenId) this.begunOn = null
  }

  /** The host has stepped in, so forget earlier trouble and try again at once. */
  forgive(): void {
    this.playerTrouble = null
    this.retryAt = null
  }

  /** Everyone waits until the lead says where it is. */
  waitForLead(now: number): void {
    this.known = { ...this.known, positionSeconds: this.positionNow(now), at: now, isStalled: true }
  }

  /** Takes over what was just saved. A song or state that changed starts from the saved position. */
  follow(space: Space, now: number): void {
    this.isFullyRemote = space.isFullyRemote
    this.isOldQueue = space.isOldQueue
    if (this.known.entryId === space.currentEntryId && this.known.state === space.playback) return
    if (this.known.entryId !== space.currentEntryId) {
      this.hasReloaded = false
      this.begunOn = null
      this.leftAtSeconds = null
    }
    this.known = fromRow(space)
    this.progressAt = now
  }

  clock(now: number): PlaybackClock {
    const { entryId, state, isStalled } = this.known
    return {
      entryId,
      state,
      positionSeconds: this.positionNow(now),
      isStalled,
      lead: this.lead && { speakerId: this.lead.id, memberId: this.lead.memberId, kind: this.lead.kind },
      isFullyRemote: this.isFullyRemote,
      trouble: this.#trouble(),
    }
  }

  #trouble(): Trouble | null {
    if (this.isOldQueue) return 'old-queue'
    if (this.playerTrouble) return this.playerTrouble
    if (this.failures >= FAILURES_BEFORE_SLOWING) return 'songs-failing'
    if (this.known.state === 'interrupted' && this.lead && !this.lead.isVisible) return 'stage-hidden'
    if (this.known.state === 'interrupted' && !this.lead && !this.isFullyRemote) return 'room-lost'
    return null
  }
}

function fromRow(space: Space): KnownPosition {
  return {
    entryId: space.currentEntryId,
    state: space.playback,
    positionSeconds: space.positionSeconds,
    at: space.positionAt.getTime(),
    isStalled: false,
  }
}
