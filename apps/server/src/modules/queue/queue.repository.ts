import type { Transaction } from '../../core/db.ts'
import { LIMITS, type EntryStatus, type Song } from '@musicspace/contracts'
import type { Colours } from '../catalog/artwork-colours.ts'
import { withVotes, type EntryWithVotes } from '../spaces/space-view.ts'

const OPEN = ['waiting', 'playing'] as const

/** Every method runs inside a change, on a locked space. */
export class QueueRepository {
  find(tx: Transaction, spaceId: string, entryId: string): Promise<EntryWithVotes | null> {
    return tx.entry.findFirst({ where: { id: entryId, spaceId }, include: withVotes })
  }

  listWaiting(tx: Transaction, spaceId: string): Promise<EntryWithVotes[]> {
    return tx.entry.findMany({ where: { spaceId, status: 'waiting' }, include: withVotes })
  }

  add(tx: Transaction, spaceId: string, memberId: string, song: Song, [firstColour, secondColour]: Colours, now: Date): Promise<EntryWithVotes> {
    const { videoId, title, channel, thumbnailUrl, durationSeconds } = song
    return tx.entry.create({
      data: { spaceId, addedById: memberId, videoId, title, channel, thumbnailUrl, durationSeconds, firstColour, secondColour, addedAt: now, detailsFetchedAt: now },
      include: withVotes,
    })
  }

  async setVote(tx: Transaction, entryId: string, memberId: string, wanted: boolean): Promise<void> {
    if (wanted) await tx.vote.upsert({ where: { entryId_memberId: { entryId, memberId } }, create: { entryId, memberId }, update: {} })
    else await tx.vote.deleteMany({ where: { entryId, memberId } })
  }

  setStatus(tx: Transaction, entryId: string, status: EntryStatus, finishedAt: Date | null = null): Promise<EntryWithVotes> {
    return tx.entry.update({ where: { id: entryId }, data: { status, finishedAt }, include: withVotes })
  }

  async delete(tx: Transaction, ids: string[]): Promise<void> {
    await tx.entry.deleteMany({ where: { id: { in: ids } } })
  }

  async listOpenIds(tx: Transaction, spaceId: string): Promise<string[]> {
    const entries = await tx.entry.findMany({ where: { spaceId, status: { in: [...OPEN] } }, select: { id: true } })
    return entries.map((entry) => entry.id)
  }

  /** Finished songs beyond the ones a space lists. */
  async listForgettable(tx: Transaction, spaceId: string): Promise<string[]> {
    const entries = await tx.entry.findMany({
      where: { spaceId, status: { in: ['played', 'skipped', 'unplayable'] } },
      orderBy: { finishedAt: 'desc' },
      skip: LIMITS.playedSongs,
      select: { id: true },
    })
    return entries.map((entry) => entry.id)
  }
}
