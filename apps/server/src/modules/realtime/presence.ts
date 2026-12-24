/** Which people have the space open right now, on how many tabs and devices. Kept in memory. */
export class Presence {
  #sockets = new Map<string, Map<string, Set<string>>>()

  /** Returns true when this is the person's first open tab. */
  add(spaceId: string, memberId: string, socketId: string): boolean {
    const members = this.#sockets.get(spaceId) ?? new Map<string, Set<string>>()
    const sockets = members.get(memberId) ?? new Set<string>()
    const isFirst = sockets.size === 0
    sockets.add(socketId)
    members.set(memberId, sockets)
    this.#sockets.set(spaceId, members)
    return isFirst
  }

  /** Returns true when that was the person's last open tab. */
  remove(spaceId: string, memberId: string, socketId: string): boolean {
    const members = this.#sockets.get(spaceId)
    const sockets = members?.get(memberId)
    if (!members || !sockets?.delete(socketId) || sockets.size > 0) return false
    members.delete(memberId)
    if (members.size === 0) this.#sockets.delete(spaceId)
    return true
  }

  has(spaceId: string, memberId: string): boolean {
    return this.#sockets.get(spaceId)?.has(memberId) ?? false
  }

  count(spaceId: string): number {
    return this.#sockets.get(spaceId)?.size ?? 0
  }

  members(spaceId: string): string[] {
    return [...(this.#sockets.get(spaceId)?.keys() ?? [])]
  }
}
