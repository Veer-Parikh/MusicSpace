import type { Song } from '@musicspace/contracts'
import type { Database } from '../../core/db.ts'

export class CatalogRepository {
  readonly #db: Database

  constructor(db: Database) {
    this.#db = db
  }

  async findSearch(query: string, newerThan: Date): Promise<Song[] | null> {
    const cached = await this.#db.searchCache.findFirst({ where: { query, fetchedAt: { gt: newerThan } } })
    // Only `saveSearch` writes this column.
    return cached ? (cached.results as unknown as Song[]) : null
  }

  async saveSearch(query: string, songs: readonly Song[]): Promise<void> {
    const data = { results: songs.map((song) => ({ ...song })), fetchedAt: new Date() }
    await this.#db.searchCache.upsert({ where: { query }, create: { query, ...data }, update: data })
  }

  async countSearches(since: Date, by: { spaceId: string } | { userId: string }): Promise<number> {
    return this.#db.searchUse.count({ where: { ...by, searchedAt: { gt: since } } })
  }

  async recordSearch(spaceId: string, userId: string): Promise<void> {
    await this.#db.searchUse.create({ data: { spaceId, userId } })
  }
}
