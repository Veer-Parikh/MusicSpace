import type { Database } from '../../core/db.ts'

export class PlaybackRepository {
  readonly #db: Database

  constructor(db: Database) {
    this.#db = db
  }

  /** Keeps the position while a song plays, so a restart can pick up nearby. Skipped if the song has moved on. */
  async savePosition(spaceId: string, entryId: string, positionSeconds: number, at: Date): Promise<void> {
    await this.#db.space.updateMany({
      where: { id: spaceId, currentEntryId: entryId, playback: 'playing' },
      data: { positionSeconds, positionAt: at, lastActiveAt: at },
    })
  }

  /** After a restart no speaker is connected, so nothing can be playing. */
  async interruptAll(): Promise<void> {
    await this.#db.space.updateMany({ where: { playback: 'playing' }, data: { playback: 'interrupted', revision: { increment: 1 } } })
  }
}
