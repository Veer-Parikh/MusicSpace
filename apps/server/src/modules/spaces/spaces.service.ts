import { randomInt } from 'node:crypto'
import { CODE_ALPHABET, CODE_LENGTH, LIMITS, type OwnSpace, type SpaceSummary, type SpaceView } from '@musicspace/contracts'
import { AppError, UnknownCodeError } from '../../core/errors.ts'
import type { LiveChannel } from '../../core/live-channel.ts'
import type { Member, Space } from '../../generated/prisma/client.ts'
import type { Viewer } from '../auth/viewer.ts'
import type { Presence } from '../realtime/presence.ts'
import type { SpaceChange, SpaceChanges } from './space-changes.ts'
import { toEntryView, toMemberView } from './space-view.ts'
import type { SpacesRepository } from './spaces.repository.ts'

/** Lamp colours, handed out in turn. All read clearly behind dark initials. */
const LAMP_COLOURS = ['#ffc46b', '#e4775e', '#8fc1a9', '#f2c14e', '#e9a0a0', '#9cc4d4', '#dd9a5c', '#c5d17b', '#d9b3dd', '#f0dfb0'] as const

export interface Access {
  space: Space
  member: Member
  isHost: boolean
}

const createCode = (): string => Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')
const lampColour = (index: number): string => LAMP_COLOURS[index % LAMP_COLOURS.length] ?? LAMP_COLOURS[0]

export class SpacesService {
  readonly #repository: SpacesRepository
  readonly #changes: SpaceChanges
  readonly #presence: Presence
  readonly #live: LiveChannel

  constructor(repository: SpacesRepository, changes: SpaceChanges, presence: Presence, live: LiveChannel) {
    this.#repository = repository
    this.#changes = changes
    this.#presence = presence
    this.#live = live
  }

  async create(viewer: Viewer, name: string): Promise<{ code: string }> {
    if (viewer.isGuest) throw new AppError('not-allowed', 'Create an account to start a space.')
    if ((await this.#repository.countByHost(viewer.userId)) >= LIMITS.spacesPerHost) throw new AppError('too-many-spaces')
    for (let attempt = 0; attempt < 5; attempt++) {
      const space = await this.#repository.create({
        code: createCode(),
        name,
        hostId: viewer.userId,
        hostName: viewer.name.slice(0, LIMITS.personName),
        colour: lampColour(0),
      })
      if (space) return { code: space.code }
    }
    throw new AppError('server-error')
  }

  async listOwn(viewer: Viewer): Promise<OwnSpace[]> {
    const spaces = await this.#repository.listByHost(viewer.userId)
    return spaces.map(({ code, name, lastActiveAt, _count }) => ({
      code,
      name,
      waitingSongs: _count.entries,
      lastActiveAt: lastActiveAt.getTime(),
    }))
  }

  /** What someone may know about a space before joining it: its name. */
  async summary(code: string, viewer: Viewer | null): Promise<SpaceSummary> {
    const space = await this.#find(code)
    const member = viewer && (await this.#repository.findMember(space.id, viewer.userId))
    if (member?.removedAt) throw new AppError('removed-from-space')
    return {
      code: space.code,
      name: space.name,
      isMember: Boolean(member && !member.leftAt),
      isHost: viewer?.userId === space.hostId,
    }
  }

  /** Checks that someone belongs to a space. Every action inside a space starts here. */
  async access(code: string, viewer: Viewer): Promise<Access> {
    const space = await this.#find(code)
    const member = await this.#repository.findMember(space.id, viewer.userId)
    if (member?.removedAt) throw new AppError('removed-from-space')
    if (!member || member.leftAt) throw new AppError('not-a-member')
    return { space, member, isHost: space.hostId === viewer.userId }
  }

  async hostAccess(code: string, viewer: Viewer): Promise<Access> {
    const access = await this.access(code, viewer)
    if (!access.isHost) throw new AppError('not-allowed')
    return access
  }

  /** Joining again is fine: it updates the name and keeps the person's songs and votes. */
  async join(code: string, viewer: Viewer, name: string): Promise<void> {
    const space = await this.#find(code)
    const existing = await this.#repository.findMember(space.id, viewer.userId)
    if (existing?.removedAt) throw new AppError('removed-from-space')
    await this.#changes.run(space.id, async (change) => {
      const colour = existing?.colour ?? lampColour(await this.#repository.countMembers(change.tx, space.id))
      const member = await this.#repository.saveMember(change.tx, { spaceId: space.id, userId: viewer.userId, name, colour })
      if (this.#presence.has(space.id, member.id)) change.showMember(toMemberView(member, space.hostId, true))
    })
  }

  async leave(code: string, viewer: Viewer): Promise<void> {
    const { space, member, isHost } = await this.access(code, viewer)
    if (isHost) throw new AppError('not-allowed', 'This is your space. You can delete it instead.')
    await this.#changes.run(space.id, async (change) => {
      const left = await this.#repository.updateMember(change.tx, member.id, { leftAt: change.now })
      change.showMember(toMemberView(left, space.hostId, false))
    })
  }

  async rename(code: string, viewer: Viewer, name: string): Promise<void> {
    const { space } = await this.hostAccess(code, viewer)
    await this.#changes.run(space.id, async (change) => change.set({ name }))
  }

  async delete(code: string, viewer: Viewer): Promise<void> {
    const { space } = await this.hostAccess(code, viewer)
    await this.#delete(space.id)
  }

  /** For a host who is deleting their account. */
  async deleteAllOf(userId: string): Promise<void> {
    for (const { id } of await this.#repository.listByHost(userId)) await this.#delete(id)
  }

  async #delete(spaceId: string): Promise<void> {
    await this.#repository.delete(spaceId)
    this.#live.close(spaceId, 'deleted')
  }

  async isInside(code: string, viewer: Viewer): Promise<boolean> {
    return this.access(code, viewer).then(
      () => true,
      () => false,
    )
  }

  /** Inside a change: someone may have been removed since their request began. */
  async checkStillInside(change: SpaceChange, memberId: string): Promise<void> {
    const member = await this.#repository.findMemberById(change.tx, change.space.id, memberId)
    if (!member || member.removedAt) throw new AppError('removed-from-space')
  }

  /** Takes away someone's waiting songs and votes, and stops that browser coming back. */
  async removeMember(code: string, viewer: Viewer, memberId: string): Promise<void> {
    const { space, member: host } = await this.hostAccess(code, viewer)
    if (memberId === host.id) throw new AppError('not-allowed', 'You cannot remove yourself from your own space.')
    await this.#changes.run(space.id, async (change) => {
      const member = await this.#repository.findMemberById(change.tx, space.id, memberId)
      if (!member) throw new AppError('not-found')
      const mine = await change.tx.entry.findMany({ where: { spaceId: space.id, addedById: memberId, status: 'waiting' }, select: { id: true } })
      const voted = await change.tx.vote.findMany({ where: { memberId, entry: { status: 'waiting' } }, select: { entryId: true } })
      await change.tx.entry.deleteMany({ where: { id: { in: mine.map((entry) => entry.id) } } })
      await change.tx.vote.deleteMany({ where: { memberId, entry: { status: 'waiting' } } })
      await this.#repository.updateMember(change.tx, memberId, { removedAt: change.now })
      const affected = await change.tx.entry.findMany({
        where: { id: { in: voted.map((vote) => vote.entryId) } },
        include: { votes: { select: { memberId: true }, orderBy: { votedAt: 'asc' } } },
      })
      change.showEntries(...affected.map(toEntryView))
      change.hideEntries(...mine.map((entry) => entry.id))
      change.hideMember(memberId)
    })
    this.#live.close(space.id, 'removed', memberId)
  }

  /** The whole space, for someone who has just opened it. */
  async view(space: Space, viewerMemberId: string): Promise<SpaceView> {
    const entries = await this.#repository.listShownEntries(space.id)
    const connected = this.#presence.members(space.id)
    const named = new Set([viewerMemberId, ...connected, ...entries.flatMap((entry) => entry.addedById ?? [])])
    const members = await this.#repository.listMembers(space.id, [...named])
    return {
      code: space.code,
      name: space.name,
      entries: entries.map(toEntryView),
      currentEntryId: space.currentEntryId,
      playback: space.playback,
      members: members.map((member) => toMemberView(member, space.hostId, connected.includes(member.id))),
    }
  }

  /** Lights or darkens someone's lamp. */
  async showPresence(spaceId: string, memberId: string): Promise<void> {
    await this.#changes.run(spaceId, async (change) => {
      const member = await this.#repository.findMemberById(change.tx, spaceId, memberId)
      if (!member || member.removedAt) return
      const seen = await this.#repository.updateMember(change.tx, memberId, { lastSeenAt: change.now })
      change.showMember(toMemberView(seen, change.space.hostId, this.#presence.has(spaceId, memberId)))
    })
  }

  async #find(code: string): Promise<Space> {
    const space = await this.#repository.findByCode(code)
    if (!space) throw new UnknownCodeError()
    return space
  }
}
