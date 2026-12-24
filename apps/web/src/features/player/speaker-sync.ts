import { FOLLOW_TOLERANCE_SECONDS, positionAt, type PlaybackClock, type SpeakerReport } from '@musicspace/contracts'
import type { PlayableSong, Player, PlayerState } from './player.ts'

export interface SyncInput {
  clock: PlaybackClock
  /** When the clock arrived, by the same clock as `now`. */
  clockAt: number
  song: (PlayableSong & { entryId: string }) | null
  /** This device sets the time and the others follow it. */
  isLead: boolean
  /** More than half of the player can be seen. YouTube only allows a video to start then. */
  isVisible: boolean
}

/** Something the person at this device should know. */
export type SpeakerNote = 'press-play' | 'cannot-play' | 'no-player'

interface Outputs {
  report(report: SpeakerReport): void
  ended(entryId: string): void
  failed(entryId: string, code: number): void
  note(note: SpeakerNote | null): void
}

/** Jumping makes a player load for a moment. Give it time before judging it again. */
const SETTLE_MS = 3000
const MOVED_SECONDS = 0.2

/** Keeps one player in step with the space: it leads by reporting, or follows by correcting itself. */
export class SpeakerSync {
  readonly #player: Player
  readonly #out: Outputs
  readonly #now: () => number
  #input: SyncInput | null = null
  #state: PlayerState = 'paused'
  #loadedEntryId: string | null = null
  #settledAt = 0
  /** Someone pressed pause in the video itself. Leave it alone until they press play. */
  #isHeldHere = false
  #hasFailed = false
  #reportedPosition = 0

  constructor(player: Player, out: Outputs, now: () => number) {
    this.#player = player
    this.#out = out
    this.#now = now
  }

  update(input: SyncInput): void {
    if (input.isVisible && !this.#input?.isVisible) this.#isHeldHere = false
    this.#input = input
    this.#apply()
  }

  /** Call every 2 seconds. */
  tick(): void {
    const input = this.#input
    if (!input?.song || input.clock.state !== 'playing' || this.#loadedEntryId !== input.song.entryId) return
    if (!input.isLead) {
      this.#correct(input)
      return
    }
    if (this.#state === 'ended') {
      // Say it again in case the first time was lost. The server moves on only once.
      this.#report('playing')
      this.#out.ended(input.song.entryId)
      return
    }
    const hasMoved = Math.abs(this.#player.position() - this.#reportedPosition) >= MOVED_SECONDS
    // During an advert the player says it is playing, but the song stands still.
    if (this.#state === 'paused') this.#report('paused')
    else this.#report(this.#state === 'playing' && hasMoved ? 'playing' : 'stalled')
  }

  reload(): void {
    this.#loadedEntryId = null
    this.#apply()
  }

  destroy(): void {
    this.#input = null
    this.#player.destroy()
  }

  handleState(state: PlayerState): void {
    this.#state = state
    if (state === 'playing') {
      this.#isHeldHere = false
      this.#out.note(null)
    }
    if (state === 'paused' && this.#shouldPlay()) this.#isHeldHere = true
    if (this.#input?.isLead && (state === 'playing' || state === 'ended')) {
      this.#reportedPosition = Number.NEGATIVE_INFINITY
      this.tick()
    }
  }

  handleError(code: number): void {
    this.#hasFailed = true
    const input = this.#input
    if (!input?.song || this.#loadedEntryId !== input.song.entryId) return
    // Only the lead's errors move the queue. A follower waits for the next song.
    if (input.isLead) this.#out.failed(input.song.entryId, code)
    else this.#out.note('cannot-play')
  }

  #shouldPlay(): boolean {
    const input = this.#input
    return input !== null && input.clock.state === 'playing' && (input.isLead || !input.clock.isStalled)
  }

  #apply(): void {
    const input = this.#input
    if (!input) return
    const isCurrent = input.song !== null && input.song.entryId === input.clock.entryId
    if (!isCurrent || !this.#shouldPlay()) {
      if (this.#state === 'playing' || this.#state === 'loading') this.#player.pause()
      // A song that never got going has no place to carry on from, so load it afresh next time.
      if (this.#state === 'loading') this.#loadedEntryId = null
      return
    }
    if (this.#loadedEntryId !== input.song?.entryId) {
      if (!input.song || !input.isVisible) return
      this.#loadedEntryId = input.song.entryId
      this.#hasFailed = false
      this.#isHeldHere = false
      this.#state = 'loading'
      this.#reportedPosition = Number.NEGATIVE_INFINITY
      this.#settledAt = this.#now() + SETTLE_MS
      this.#out.note(null)
      this.#player.load(input.song, this.#target(input))
      return
    }
    if (this.#hasFailed) return
    if (this.#state === 'paused' && !this.#isHeldHere) {
      this.#state = 'loading'
      this.#player.play()
    }
    if (!input.isLead) this.#correct(input)
  }

  #correct(input: SyncInput): void {
    if (this.#state !== 'playing' || input.clock.isStalled || this.#now() < this.#settledAt) return
    const target = this.#target(input)
    if (Math.abs(this.#player.position() - target) <= FOLLOW_TOLERANCE_SECONDS) return
    this.#settledAt = this.#now() + SETTLE_MS
    this.#player.seek(target)
  }

  #target({ clock, clockAt }: SyncInput): number {
    return positionAt({ ...clock, at: clockAt }, this.#now())
  }

  #report(state: SpeakerReport['state']): void {
    const entryId = this.#input?.song?.entryId
    if (!entryId) return
    const positionSeconds = Math.max(0, this.#player.position())
    this.#reportedPosition = positionSeconds
    this.#out.report({ entryId, state, positionSeconds })
  }
}
