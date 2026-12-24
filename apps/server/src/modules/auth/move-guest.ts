import type { Database } from '../../core/db.ts'

/** A guest who signs up or signs in keeps their places, songs and votes. */
export async function moveGuestToAccount(db: Database, guestId: string, accountId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const guestPlaces = await tx.member.findMany({ where: { userId: guestId } })
    for (const guest of guestPlaces) {
      const own = await tx.member.findUnique({ where: { spaceId_userId: { spaceId: guest.spaceId, userId: accountId } } })
      if (!own) {
        await tx.member.update({ where: { id: guest.id }, data: { userId: accountId } })
        continue
      }
      // They are in this space twice. Fold the guest into the account's own place.
      await tx.entry.updateMany({ where: { addedById: guest.id }, data: { addedById: own.id } })
      const votes = await tx.vote.findMany({ where: { memberId: guest.id } })
      await tx.vote.createMany({ data: votes.map(({ entryId }) => ({ entryId, memberId: own.id })), skipDuplicates: true })
      // A removed guest stays removed under their account, but a host always keeps their own space.
      const isHost = (await tx.space.count({ where: { id: guest.spaceId, hostId: accountId } })) > 0
      const removedAt = isHost ? null : (own.removedAt ?? guest.removedAt)
      await tx.member.update({ where: { id: own.id }, data: { leftAt: null, removedAt } })
      await tx.member.delete({ where: { id: guest.id } })
    }
  })
}
