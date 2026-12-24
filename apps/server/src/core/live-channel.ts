import type { ClientEvents, PlaybackClock, ServerEvents, SpaceClosedReason, SpacePatch } from '@musicspace/contracts'
import type { Server } from 'socket.io'

export type LiveServer = Server<ClientEvents, ServerEvents>

/** Sends live events to browsers. Modules use this and never see the socket library. */
export class LiveChannel {
  #io: LiveServer | null = null

  attach(io: LiveServer): void {
    this.#io = io
  }

  patch(spaceId: string, patch: SpacePatch): void {
    this.#io?.to(spaceId).emit('space:patch', patch)
  }

  clock(spaceId: string, clock: PlaybackClock): void {
    this.#io?.to(spaceId).emit('space:clock', clock)
  }

  stopSpeaker(socketId: string): void {
    this.#io?.to(socketId).emit('speaker:stopped', 'replaced')
  }

  reloadSpeaker(socketId: string): void {
    this.#io?.to(socketId).emit('speaker:reload')
  }

  /** Tells everyone, or one person, that the space is closed to them, and drops their connection to it. */
  close(spaceId: string, reason: SpaceClosedReason, memberId?: string): void {
    const target = memberId ? memberRoom(memberId) : spaceId
    this.#io?.to(target).emit('space:closed', reason)
    this.#io?.in(target).disconnectSockets()
  }
}

export const memberRoom = (memberId: string): string => `member:${memberId}`
