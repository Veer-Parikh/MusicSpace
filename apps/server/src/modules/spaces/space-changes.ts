import type { Entry, Member, SpacePatch } from '@musicspace/contracts'
import type { Space } from '../../generated/prisma/client.ts'
import type { Database, Transaction } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { KeyedQueue } from '../../core/keyed-queue.ts'

const QUIET_MS = 12 * 60 * 60 * 1000

export type SpaceUpdate = Partial<
  Pick<Space, 'name' | 'currentEntryId' | 'playback' | 'positionSeconds' | 'positionAt' | 'isFullyRemote' | 'isOldQueue' | 'lastActiveAt'>
>

/** One change to one space, while it is locked. */
export class SpaceChange {
  readonly tx: Transaction
  /** The space as it will be saved. */
  space: Space
  readonly now: Date
  #update: SpaceUpdate = {}
  #entries = new Map<string, Entry>()
  #removedEntries = new Set<string>()
  #members = new Map<string, Member>()
  #removedMembers = new Set<string>()

  constructor(tx: Transaction, space: Space, now: Date) {
    this.tx = tx
    this.space = space
    this.now = now
  }

  set(update: SpaceUpdate): void {
    Object.assign(this.#update, update)
    this.space = { ...this.space, ...update }
  }

  showEntries(...entries: Entry[]): void {
    for (const entry of entries) this.#entries.set(entry.id, entry)
  }

  hideEntries(...ids: string[]): void {
    for (const id of ids) {
      this.#entries.delete(id)
      this.#removedEntries.add(id)
    }
  }

  showMember(member: Member): void {
    this.#members.set(member.id, member)
  }

  hideMember(id: string): void {
    this.#members.delete(id)
    this.#removedMembers.add(id)
  }

  /** Records that people are using the space. Coming back after 12 quiet hours marks the queue as old. */
  async touch(): Promise<void> {
    await this.checkAge()
    this.set({ lastActiveAt: this.now })
  }

  async checkAge(): Promise<void> {
    if (this.space.isOldQueue || this.now.getTime() - this.space.lastActiveAt.getTime() < QUIET_MS) return
    const leftOver = await this.tx.entry.count({ where: { spaceId: this.space.id, status: { in: ['waiting', 'playing'] } } })
    if (leftOver > 0) this.set({ isOldQueue: true })
  }

  /** What to save, and what to tell people. Null when nothing they can see has changed. */
  finish(): { update: SpaceUpdate; patch: Omit<SpacePatch, 'revision'> | null } {
    const { name, currentEntryId, playback } = this.#update
    const patch: Omit<SpacePatch, 'revision'> = {
      ...(name !== undefined && { name }),
      ...(currentEntryId !== undefined && { currentEntryId }),
      ...(playback !== undefined && { playback }),
      ...(this.#entries.size > 0 && { entries: [...this.#entries.values()] }),
      ...(this.#removedEntries.size > 0 && { removedEntryIds: [...this.#removedEntries] }),
      ...(this.#members.size > 0 && { members: [...this.#members.values()] }),
      ...(this.#removedMembers.size > 0 && { removedMemberIds: [...this.#removedMembers] }),
    }
    return { update: this.#update, patch: Object.keys(patch).length > 0 ? patch : null }
  }
}

export interface ChangeListener {
  /** Runs inside every change, before it is saved, so playback can react to it. */
  beforeSave(change: SpaceChange): Promise<void>
  /** Runs once the change is saved. */
  afterSave(space: Space, patch: SpacePatch | null, update: SpaceUpdate): void
}

/**
 * The only way to change a space. It locks the space, applies the change, raises
 * the revision and saves. People hear about it only after that, and in order.
 */
export class SpaceChanges {
  readonly #db: Database
  readonly #queue = new KeyedQueue()
  readonly #now: () => number
  #listener: ChangeListener | null = null

  constructor(db: Database, now: () => number = Date.now) {
    this.#db = db
    this.#now = now
  }

  listen(listener: ChangeListener): void {
    this.#listener = listener
  }

  /** Waits for the changes already under way in this space, then runs something that saves nothing. */
  inTurn<T>(spaceId: string, job: () => T): Promise<T> {
    return this.#queue.run(spaceId, async () => job())
  }

  run<T>(spaceId: string, work: (change: SpaceChange) => Promise<T>): Promise<T> {
    return this.#queue.run(spaceId, async () => {
      const { result, space, patch, update } = await this.#db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "Space" WHERE id = ${spaceId}::uuid FOR UPDATE`
        const current = await tx.space.findUnique({ where: { id: spaceId } })
        if (!current) throw new AppError('not-found')
        const change = new SpaceChange(tx, current, new Date(this.#now()))
        const result = await work(change)
        await this.#listener?.beforeSave(change)
        const { update, patch } = change.finish()
        const space = await tx.space.update({ where: { id: spaceId }, data: { ...update, ...(patch && { revision: { increment: 1 } }) } })
        return { result, space, patch: patch && { ...patch, revision: space.revision }, update }
      })
      this.#listener?.afterSave(space, patch, update)
      return result
    })
  }
}
