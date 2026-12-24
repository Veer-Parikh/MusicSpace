import type { Entry as EntryView, Member as MemberView } from '@musicspace/contracts'
import type { Entry, Member } from '../../generated/prisma/client.ts'

export type EntryWithVotes = Entry & { votes: { memberId: string }[] }

/** For Prisma queries whose result goes to `toEntryView`. */
export const withVotes = { votes: { select: { memberId: true }, orderBy: { votedAt: 'asc' } } } as const

export function toEntryView(entry: EntryWithVotes): EntryView {
  return {
    id: entry.id,
    videoId: entry.videoId,
    title: entry.title,
    channel: entry.channel,
    thumbnailUrl: entry.thumbnailUrl,
    durationSeconds: entry.durationSeconds,
    colours: [entry.firstColour, entry.secondColour],
    addedBy: entry.addedById,
    addedAt: entry.addedAt.getTime(),
    status: entry.status,
    voterIds: entry.votes.map((vote) => vote.memberId),
    finishedAt: entry.finishedAt?.getTime() ?? null,
  }
}

/** What other people may see of someone. Never their email or account id. */
export function toMemberView(member: Member, hostId: string, isConnected: boolean): MemberView {
  return { id: member.id, name: member.name, colour: member.colour, isHost: member.userId === hostId, isConnected }
}
