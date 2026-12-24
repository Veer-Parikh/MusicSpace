import type { Entry } from '@musicspace/contracts'

/** Songs that have had their turn, latest first. */
export const listPlayed = (entries: readonly Entry[]): Entry[] =>
  entries.filter((entry) => entry.finishedAt !== null).toSorted((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
