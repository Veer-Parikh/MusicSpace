import type { Entry } from './types.ts'

/** Most votes first, then earliest added. The id settles exact ties so every device agrees. */
const byRank = (a: Entry, b: Entry): number =>
  b.voterIds.length - a.voterIds.length || a.addedAt - b.addedAt || (a.id < b.id ? -1 : 1)

export function sortQueue(entries: readonly Entry[]): Entry[] {
  return entries.filter((entry) => entry.status === 'waiting').sort(byRank)
}

export function toggleVote(entries: readonly Entry[], entryId: string, memberId: string): Entry[] {
  return entries.map((entry) => {
    if (entry.id !== entryId || entry.status !== 'waiting') return entry
    const voterIds = entry.voterIds.includes(memberId)
      ? entry.voterIds.filter((id) => id !== memberId)
      : [...entry.voterIds, memberId]
    return { ...entry, voterIds }
  })
}

export type AddOutcome = 'added' | 'voted' | 'already-voted'

/** Adds a song, or votes for it when the same video is already waiting. */
export function addOrVote(
  entries: readonly Entry[],
  candidate: Entry,
  memberId: string,
): { entries: Entry[]; outcome: AddOutcome } {
  const waiting = entries.find((e) => e.status === 'waiting' && e.videoId === candidate.videoId)
  if (!waiting) return { entries: [...entries, candidate], outcome: 'added' }
  if (waiting.voterIds.includes(memberId)) return { entries: [...entries], outcome: 'already-voted' }
  return { entries: toggleVote(entries, waiting.id, memberId), outcome: 'voted' }
}
