import { FOLLOW_TOLERANCE_SECONDS, PLAYER_MISSING_CODE, positionAt, type PlaybackClock, type SpeakerReport } from '@musicspace/contracts'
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
  /** This person may start the space's music again. */
  canResume: boolean
}

/** Something the person at this device should know. */
export type SpeakerNote = 'press-play' | 'cannot-play' | 'no-player'

interface Outputs {
  report(report: SpeakerReport): void
  ended(entryId: string): void
  failed(entryId: string, code: number): void
  note(note: SpeakerNote | null): void
  /** Someone pressed play in the video itself while the space was paused. */
  resume(): void
}

/** Jumping makes a player load for a moment. Give it time before judging it again. */
const SETTLE_MS = 3000
const MOVED_SECONDS = 0.2
/** How far a lead may be from the room's clock after a short drop and still be the one who is right. */
const REJOIN_TOLERANCE_SECONDS = 3
/** A player says it has paused a moment after it was asked to. Later than this, a person did it. */
const OWN_PAUSE_MS = 2000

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
  /** When this class last asked for a pause that the player hasn't confirmed yet. */
  #pauseAskedAt = Number.NEGATIVE_INFINITY
  #hasFailed = false
  #reportedPosition = 0

  constructor(player: Player, out: Outputs, now: () => number) {
    this.#player = player
    this.#out = out
    this.#now = now
  }

  update(input: SyncInput): void {
    const previous = this.#input
    const hasResumed = input.clock.state === 'playing' && previous?.clock.state !== 'playing'
    if (hasResumed || (input.isVisible && !previous?.isVisible)) this.#isHeldHere = false
    this.#input = input
    this.#apply()
  }

  /**
   * The connection was away and is back. A lead that never stopped tells the others where the song is.
   * If the room is somewhere else entirely, someone has moved the song since, so it goes there instead.
   */
  rejoin(input: SyncInput): void {
    this.update(input)
    if (!input.isLead) return
    const distance = Math.abs(this.#player.position() - this.#target(input))
    if (this.#state === 'playing' && !input.clock.isStalled && distance > REJOIN_TOLERANCE_SECONDS) {
      this.#correct(input)
      return
    }
    this.#reportedPosition = Number.NEGATIVE_INFINITY
    this.tick()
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

  /** Failure to initialize the player says nothing about the song. Keep it in place. */
  handleUnavailable(): void {
    const input = this.#input
    if (!input) return
    this.#hasFailed = true
    this.#out.note('no-player')
    if (input.isLead && input.song) this.#out.failed(input.song.entryId, PLAYER_MISSING_CODE)
  }

  destroy(): void {
    this.#input = null
    this.#player.destroy()
  }

  handleState(state: PlayerState): void {
    if (!this.#input) return
    this.#state = state
    if (state === 'playing') {
      this.#isHeldHere = false
      this.#out.note(null)
      if (!this.#shouldPlay()) this.#handleUnexpectedPlay()
    }
    if (state === 'paused') this.#handlePause()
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

  #handlePause(): void {
    const isOwn = this.#isOwnPause()
    this.#pauseAskedAt = Number.NEGATIVE_INFINITY
    if (!this.#shouldPlay()) return
    // The space carried on before our own pause came through, so undo it. A person's pause stays.
    if (isOwn) this.#apply()
    else this.#isHeldHere = true
  }

  #handleUnexpectedPlay(): void {
    const input = this.#input
    if (input?.clock.state === 'paused' && input.canResume && !this.#isOwnPause()) this.#out.resume()
    else this.#pause()
  }

  #isOwnPause(): boolean {
    return this.#now() - this.#pauseAskedAt < OWN_PAUSE_MS
  }

  #pause(): void {
    this.#pauseAskedAt = this.#now()
    this.#player.pause()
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
      if (this.#state === 'playing' || this.#state === 'loading') this.#pause()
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
