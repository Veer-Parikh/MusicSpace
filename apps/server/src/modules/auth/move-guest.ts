import type { Database } from '../../core/db.ts'
import type { Presence } from '../realtime/presence.ts'
import type { SpaceChanges } from '../spaces/space-changes.ts'
import { toEntryView, toMemberView } from '../spaces/space-view.ts'
import type { SpacesRepository } from '../spaces/spaces.repository.ts'

interface Dependencies {
  db: Database
  changes: SpaceChanges
  repository: SpacesRepository
  presence: Presence
}

/** A guest who signs up or signs in keeps their places, songs and votes. */
export async function moveGuestToAccount({ db, changes, repository, presence }: Dependencies, guestId: string, accountId: string): Promise<void> {
  const places = await db.member.findMany({ where: { userId: guestId }, select: { spaceId: true } })
  for (const { spaceId } of places) {
    await changes.run(spaceId, async (change) => {
      const { tx, space } = change
      const guest = await tx.member.findUnique({ where: { spaceId_userId: { spaceId, userId: guestId } } })
      if (!guest) return
      const own = await tx.member.findUnique({ where: { spaceId_userId: { spaceId, userId: accountId } } })
      if (!own) {
        await tx.member.update({ where: { id: guest.id }, data: { userId: accountId } })
        return
      }
      // They are in this space twice. Fold the guest into the account's own place.
      await tx.entry.updateMany({ where: { addedById: guest.id }, data: { addedById: own.id } })
      const votes = await tx.vote.findMany({ where: { memberId: guest.id } })
      await tx.vote.createMany({ data: votes.map(({ entryId }) => ({ entryId, memberId: own.id })), skipDuplicates: true })
      // A removed guest stays removed under their account, but a host always keeps their own space.
      const isHost = space.hostId === accountId
      const removedAt = isHost ? null : (own.removedAt ?? guest.removedAt)
      const merged = await tx.member.update({ where: { id: own.id }, data: { leftAt: null, removedAt } })
      await tx.member.delete({ where: { id: guest.id } })

      // Include the changed credits and deduplicated votes in the same revision.
      change.hideMember(guest.id)
      if (removedAt) change.hideMember(own.id)
      else change.showMember(toMemberView(merged, space.hostId, presence.has(spaceId, own.id)))
      const voted = new Set(votes.map((vote) => vote.entryId))
      const entries = await repository.listShownEntries(spaceId, tx)
      change.showEntries(...entries.filter((entry) => entry.addedById === own.id || voted.has(entry.id)).map(toEntryView))
    })
  }
}
