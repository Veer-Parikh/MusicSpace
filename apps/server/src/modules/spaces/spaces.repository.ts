import type { Database, Transaction } from '../../core/db.ts'
import { LIMITS } from '@musicspace/contracts'
import { Prisma, type Member, type Space } from '../../generated/prisma/client.ts'
import { withVotes, type EntryWithVotes } from './space-view.ts'

const isDuplicate = (error: unknown): boolean => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'

export class SpacesRepository {
  readonly #db: Database

  constructor(db: Database) {
    this.#db = db
  }

  findByCode(code: string): Promise<Space | null> {
    return this.#db.space.findUnique({ where: { code } })
  }

  findById(id: string): Promise<Space | null> {
    return this.#db.space.findUnique({ where: { id } })
  }

  countByHost(hostId: string): Promise<number> {
    return this.#db.space.count({ where: { hostId } })
  }

  listByHost(hostId: string) {
    return this.#db.space.findMany({
      where: { hostId },
      orderBy: { lastActiveAt: 'desc' },
      select: { id: true, code: true, name: true, lastActiveAt: true, _count: { select: { entries: { where: { status: 'waiting' } } } } },
    })
  }

  /** Returns null when the code is already taken. */
  async create(data: { code: string; name: string; hostId: string; hostName: string; colour: string }): Promise<Space | null> {
    const { hostName, colour, ...space } = data
    try {
      return await this.#db.space.create({ data: { ...space, members: { create: { userId: space.hostId, name: hostName, colour } } } })
    } catch (error) {
      if (isDuplicate(error)) return null
      throw error
    }
  }

  async delete(id: string): Promise<void> {
    await this.#db.space.delete({ where: { id } })
  }

  findMember(spaceId: string, userId: string): Promise<Member | null> {
    return this.#db.member.findUnique({ where: { spaceId_userId: { spaceId, userId } } })
  }

  countMembers(tx: Transaction, spaceId: string): Promise<number> {
    return tx.member.count({ where: { spaceId } })
  }

  saveMember(tx: Transaction, data: { spaceId: string; userId: string; name: string; colour: string }): Promise<Member> {
    const { spaceId, userId, name } = data
    return tx.member.upsert({
      where: { spaceId_userId: { spaceId, userId } },
      create: data,
      update: { name, leftAt: null, lastSeenAt: new Date() },
    })
  }

  updateMember(tx: Transaction, id: string, data: Partial<Pick<Member, 'leftAt' | 'removedAt' | 'lastSeenAt'>>): Promise<Member> {
    return tx.member.update({ where: { id }, data })
  }

  findMemberById(tx: Transaction, spaceId: string, id: string): Promise<Member | null> {
    return tx.member.findFirst({ where: { id, spaceId } })
  }

  /** Everything a space shows: the queue, the current song and the latest finished ones. */
  async listShownEntries(spaceId: string, tx: Transaction = this.#db): Promise<EntryWithVotes[]> {
    const [open, finished] = await Promise.all([
      tx.entry.findMany({ where: { spaceId, status: { in: ['waiting', 'playing'] } }, include: withVotes, orderBy: { addedAt: 'asc' } }),
      tx.entry.findMany({
        where: { spaceId, status: { in: ['played', 'skipped', 'unplayable'] } },
        include: withVotes,
        orderBy: { finishedAt: 'desc' },
        take: LIMITS.playedSongs,
      }),
    ])
    return [...finished.reverse(), ...open]
  }

  listMembers(spaceId: string, ids: string[]): Promise<Member[]> {
    return this.#db.member.findMany({ where: { spaceId, id: { in: ids }, removedAt: null }, orderBy: { joinedAt: 'asc' } })
  }
}
