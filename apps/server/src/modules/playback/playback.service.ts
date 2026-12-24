import { couldHaveEnded, SETUP_FAULT_CODE, UNPLAYABLE_CODES, type PlaybackClock, type SpacePatch, type SpeakerKind, type SpeakerReport } from '@musicspace/contracts'
import type { Logger } from 'pino'
import { AppError } from '../../core/errors.ts'
import type { LiveChannel } from '../../core/live-channel.ts'
import type { Space } from '../../generated/prisma/client.ts'
import type { Viewer } from '../auth/viewer.ts'
import type { QueueService } from '../queue/queue.service.ts'
import type { ChangeListener, SpaceChange, SpaceChanges } from '../spaces/space-changes.ts'
import type { Access, SpacesService } from '../spaces/spaces.service.ts'
import type { PlaybackRepository } from './playback.repository.ts'
import { FAILURES_BEFORE_SLOWING, GRACE_MS, Room, SHORTEST_GRACE_MS } from './room.ts'

const STALL_MS = 60_000
const RETRY_MS = 60_000
const SAVE_EVERY_MS = 10_000

interface Dependencies {
  repository: PlaybackRepository
  spaces: SpacesService
  queue: QueueService
  changes: SpaceChanges
  live: LiveChannel
  logger: Logger
  now?: () => number
}

/**
 * Decides what plays and who leads. It takes part in every change to a space, so
 * an added song, a returning speaker or a skip all settle the same way.
 */
export class PlaybackService implements ChangeListener {
  readonly #repository: PlaybackRepository
  readonly #spaces: SpacesService
  readonly #queue: QueueService
  readonly #changes: SpaceChanges
  readonly #live: LiveChannel
  readonly #logger: Logger
  readonly #now: () => number
  readonly #rooms = new Map<string, Room>()

  constructor({ repository, spaces, queue, changes, live, logger, now = Date.now }: Dependencies) {
    this.#repository = repository
    this.#spaces = spaces
    this.#queue = queue
    this.#changes = changes
    this.#live = live
    this.#logger = logger
    this.#now = now
    changes.listen(this)
  }

  /** Called once, before anyone connects. */
  async start(): Promise<void> {
    await this.#repository.interruptAll()
  }

  clock(space: Space): PlaybackClock {
    return (this.#rooms.get(space.id) ?? new Room(space, this.#now())).clock(this.#now())
  }

  // ── Speakers ──────────────────────────────────────────────────────────────

  async startSpeaker({ space, member, isHost }: Access, socketId: string, kind: SpeakerKind, isVisible = true): Promise<PlaybackClock> {
    if (kind === 'room' && !isHost) throw new AppError('not-allowed')
    await this.#changes.run(space.id, async (change) => {
      const room = this.#rooms.get(space.id) ?? new Room(change.space, this.#now())
      this.#rooms.set(space.id, room)
      if (kind === 'room') {
        for (const other of room.speakers.values()) {
          if (other.kind !== 'room' || other.id === socketId) continue
          room.speakers.delete(other.id)
          this.#live.stopSpeaker(other.id)
        }
        change.set({ isFullyRemote: false })
      }
      room.speakers.set(socketId, { id: socketId, memberId: member.id, isHost, kind, since: this.#now(), heardAt: this.#now(), isVisible })
      room.failures = 0
      room.retryAt = null
      await change.checkAge()
    })
    this.#publish(space.id)
    return this.#rooms.get(space.id)?.clock(this.#now()) ?? this.clock(space)
  }

  /** `isGone` means the connection dropped, so the speaker gets a few seconds to come back. */
  async stopSpeaker(spaceId: string, socketId: string, { isGone }: { isGone: boolean }): Promise<void> {
    const room = this.#rooms.get(spaceId)
    const speaker = room?.speakers.get(socketId)
    if (!room || !speaker) return
    room.speakers.delete(socketId)
    const wasLead = room.lead?.id === socketId
    if (isGone) {
      if (!wasLead) return
      room.lead = null
      room.grace = { memberId: speaker.memberId, until: Math.max(speaker.heardAt + GRACE_MS, this.#now() + SHORTEST_GRACE_MS) }
      if (speaker.kind === 'room' && room.known.state === 'playing') room.freeze(this.#now())
      this.#publish(spaceId)
      return
    }
    await this.#settleNow(spaceId)
  }

  async setVisible(spaceId: string, socketId: string, isVisible: boolean): Promise<void> {
    const speaker = this.#rooms.get(spaceId)?.speakers.get(socketId)
    if (!speaker || speaker.isVisible === isVisible) return
    speaker.isVisible = isVisible
    await this.#settleNow(spaceId)
  }

  /** The lead says where it is. Anyone else is ignored. */
  report(spaceId: string, socketId: string, { entryId, state, positionSeconds }: SpeakerReport): void {
    const room = this.#rooms.get(spaceId)
    if (!room || room.lead?.id !== socketId || room.known.entryId !== entryId || room.known.state !== 'playing') return
    const now = this.#now()
    room.lead.heardAt = now
    if (state === 'paused' || positionSeconds > room.known.positionSeconds + 0.2) {
      room.progressAt = now
      room.hasReloaded = false
    }
    if (state === 'playing' && positionSeconds > 0) room.failures = 0
    room.known = { ...room.known, positionSeconds, at: now, isStalled: state !== 'playing' }
    if (now - room.savedAt >= SAVE_EVERY_MS) {
      room.savedAt = now
      this.#repository
        .savePosition(spaceId, entryId, positionSeconds, new Date(now))
        .catch((error: unknown) => this.#logger.error({ error }, 'Could not save the position'))
    }
    this.#publish(spaceId)
  }

  async ended(spaceId: string, socketId: string, entryId: string): Promise<void> {
    await this.#changes.run(spaceId, async (change) => {
      const room = this.#rooms.get(spaceId)
      if (room?.lead?.id !== socketId || change.space.currentEntryId !== entryId) return
      if (!couldHaveEnded(room.positionNow(this.#now()), await this.#queue.duration(change, entryId))) return
      await this.#moveOn(change, 'played')
    })
  }

  async failed(spaceId: string, socketId: string, entryId: string, code: number): Promise<void> {
    await this.#changes.run(spaceId, async (change) => {
      const room = this.#rooms.get(spaceId)
      if (!room || room.lead?.id !== socketId || change.space.currentEntryId !== entryId) return
      this.#logger.warn({ spaceId, code }, 'A song failed to play')
      if (code === SETUP_FAULT_CODE) {
        room.hasSetupFault = true
        this.#pause(change)
      } else if (UNPLAYABLE_CODES.has(code)) {
        await this.#fail(change, room)
      }
    })
    this.#publish(spaceId)
  }

  // ── What the host asks for ────────────────────────────────────────────────

  async skip(code: string, viewer: Viewer, endingEntryId: string): Promise<void> {
    const { space } = await this.#spaces.hostAccess(code, viewer)
    await this.#changes.run(space.id, async (change) => {
      if (change.space.currentEntryId !== endingEntryId) throw new AppError('song-changed')
      await this.#moveOn(change, 'skipped')
    })
  }

  async playNow(code: string, viewer: Viewer, entryId: string, endingEntryId: string | null): Promise<void> {
    const { space } = await this.#spaces.hostAccess(code, viewer)
    await this.#changes.run(space.id, async (change) => {
      if (change.space.currentEntryId !== endingEntryId) throw new AppError('song-changed')
      if (!(await this.#queue.isWaiting(change, entryId))) throw new AppError('song-not-waiting')
      await this.#moveOn(change, 'skipped', entryId)
    })
  }

  async pause(code: string, viewer: Viewer): Promise<void> {
    const { space } = await this.#spaces.hostAccess(code, viewer)
    await this.#changes.run(space.id, async (change) => {
      if (change.space.playback === 'playing' || change.space.playback === 'interrupted') this.#pause(change)
    })
  }

  async resume(code: string, viewer: Viewer): Promise<void> {
    const { space } = await this.#spaces.hostAccess(code, viewer)
    await this.#changes.run(space.id, async (change) => {
      const room = this.#rooms.get(space.id)
      if (room) {
        room.hasSetupFault = false
        room.retryAt = null
      }
      // Settling turns this into `playing` as soon as a speaker can play it.
      if (change.space.playback === 'paused') change.set({ playback: 'interrupted' })
    })
  }

  /** The room screen is gone and the host wants the friends elsewhere to keep listening. */
  async carryOnWithoutRoom(code: string, viewer: Viewer): Promise<void> {
    const { space } = await this.#spaces.hostAccess(code, viewer)
    await this.#changes.run(space.id, async (change) => {
      const room = this.#rooms.get(space.id)
      if (room) room.grace = null
      change.set({ isFullyRemote: true })
    })
  }

  // ── Taking part in every change ───────────────────────────────────────────

  async beforeSave(change: SpaceChange): Promise<void> {
    const now = this.#now()
    const room = this.#rooms.get(change.space.id)
    const lead = room?.pickLead(change.space.isFullyRemote, now) ?? null
    if (room) room.lead = lead

    const { playback, isOldQueue } = change.space
    if (playback === 'playing' && !lead && !room?.grace) {
      change.set({ playback: 'interrupted', positionSeconds: room?.positionNow(now) ?? change.space.positionSeconds, positionAt: change.now })
      return
    }
    const canStart = lead?.isVisible && !room?.retryAt && !isOldQueue
    if (!canStart) return
    if (playback === 'interrupted') change.set({ playback: 'playing', positionAt: change.now, lastActiveAt: change.now })
    if (playback === 'idle') {
      const nextId = await this.#queue.nextUp(change)
      if (!nextId) return
      await this.#queue.replaceCurrent(change, nextId, 'played')
      change.set({ playback: 'playing', positionSeconds: 0, positionAt: change.now, lastActiveAt: change.now })
    }
  }

  afterSave(space: Space, patch: SpacePatch | null): void {
    if (patch) this.#live.patch(space.id, patch)
    const room = this.#rooms.get(space.id)
    if (!room) {
      // Nobody is a speaker, but people still need to hear about a new song or state.
      if (patch && (patch.playback !== undefined || patch.currentEntryId !== undefined)) this.#live.clock(space.id, this.clock(space))
      return
    }
    room.follow(space, this.#now())
    this.#publish(space.id)
  }

  /** Runs every second: notices leads that stayed away, songs that stopped moving, and retries that are due. */
  async tick(): Promise<void> {
    const now = this.#now()
    await Promise.all([...this.#rooms].map(([spaceId, room]) => this.#check(spaceId, room, now).catch((error: unknown) => this.#logger.error({ error }, 'Playback check failed'))))
  }

  async #check(spaceId: string, room: Room, now: number): Promise<void> {
    if (room.grace && now >= room.grace.until) {
      await this.#settleNow(spaceId)
    } else if (room.retryAt !== null && now >= room.retryAt) {
      room.retryAt = null
      await this.#settleNow(spaceId)
    } else if (room.lead && room.known.state === 'playing' && now - room.progressAt >= STALL_MS) {
      room.progressAt = now
      if (!room.hasReloaded) {
        room.hasReloaded = true
        this.#live.reloadSpeaker(room.lead.id)
        return
      }
      const { entryId } = room.known
      await this.#changes.run(spaceId, async (change) => {
        if (change.space.currentEntryId === entryId) await this.#fail(change, room)
      })
    } else if (room.speakers.size === 0 && !room.grace && room.known.state !== 'playing') {
      this.#rooms.delete(spaceId)
    }
  }

  /** Marks the song unplayable and moves on. After three in a row it is probably the connection, so slow down. */
  async #fail(change: SpaceChange, room: Room): Promise<void> {
    room.failures += 1
    if (room.failures >= FAILURES_BEFORE_SLOWING) room.retryAt = this.#now() + RETRY_MS
    await this.#moveOn(change, 'unplayable')
  }

  /** Ends the current song. The next one starts when `beforeSave` finds a speaker that can play it. */
  async #moveOn(change: SpaceChange, endAs: 'played' | 'skipped' | 'unplayable', chosenId?: string): Promise<void> {
    const nextId = chosenId ?? (await this.#queue.nextUp(change))
    await this.#queue.replaceCurrent(change, nextId, endAs)
    change.set({ playback: nextId ? 'interrupted' : 'idle', positionSeconds: 0, positionAt: change.now, lastActiveAt: change.now })
  }

  #pause(change: SpaceChange): void {
    const room = this.#rooms.get(change.space.id)
    const positionSeconds = room?.positionNow(this.#now()) ?? change.space.positionSeconds
    change.set({ playback: 'paused', positionSeconds, positionAt: change.now })
  }

  async #settleNow(spaceId: string): Promise<void> {
    try {
      await this.#changes.run(spaceId, async () => undefined)
      this.#publish(spaceId)
    } catch (error) {
      // The space was deleted in the meantime.
      if (error instanceof AppError && error.code === 'not-found') this.#rooms.delete(spaceId)
      else throw error
    }
  }

  #publish(spaceId: string): void {
    const room = this.#rooms.get(spaceId)
    if (room) this.#live.clock(spaceId, room.clock(this.#now()))
  }
}
