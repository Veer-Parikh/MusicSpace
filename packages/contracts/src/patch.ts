import type { SpacePatch, SpaceSnapshot } from './types.ts'

const merge = <T extends { id: string }>(current: readonly T[], changed: readonly T[] = [], removed: readonly string[] = []): T[] => {
  const byId = new Map(current.map((item) => [item.id, item]))
  for (const item of changed) byId.set(item.id, item)
  for (const id of removed) byId.delete(id)
  return [...byId.values()]
}

/**
 * Applies the next change to a space. Returns the same snapshot for a change it
 * already has, and null when one was missed and the whole space is needed again.
 */
export function applyPatch(snapshot: SpaceSnapshot, patch: SpacePatch): SpaceSnapshot | null {
  if (patch.revision <= snapshot.revision) return snapshot
  if (patch.revision !== snapshot.revision + 1) return null
  const { space } = snapshot
  return {
    ...snapshot,
    revision: patch.revision,
    space: {
      ...space,
      name: patch.name ?? space.name,
      playback: patch.playback ?? space.playback,
      currentEntryId: patch.currentEntryId === undefined ? space.currentEntryId : patch.currentEntryId,
      entries: patch.entries || patch.removedEntryIds ? merge(space.entries, patch.entries, patch.removedEntryIds) : space.entries,
      members: patch.members || patch.removedMemberIds ? merge(space.members, patch.members, patch.removedMemberIds) : space.members,
    },
  }
}
