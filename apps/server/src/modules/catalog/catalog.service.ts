import { videoIdFromLink, type Song } from '@musicspace/contracts'
import { AppError } from '../../core/errors.ts'
import { KeyedQueue } from '../../core/keyed-queue.ts'
import { coloursFromArtwork, fallbackColours, type Colours } from './artwork-colours.ts'
import type { CatalogRepository } from './catalog.repository.ts'
import type { SongSource } from './song-source.ts'

const DAY_MS = 24 * 60 * 60 * 1000

export interface SearchAllowance {
  perSpace: number
  perPerson: number
}

/** Finds songs, and keeps within YouTube's daily allowance. */
export class CatalogService {
  readonly #source: SongSource
  readonly #repository: CatalogRepository
  readonly #allowance: SearchAllowance
  readonly #searching = new Map<string, Promise<Song[]>>()
  readonly #counting = new KeyedQueue()

  constructor(source: SongSource, repository: CatalogRepository, allowance: SearchAllowance) {
    this.#source = source
    this.#repository = repository
    this.#allowance = allowance
  }

  async song(videoId: string): Promise<Song> {
    const [song] = await this.#source.details([videoId])
    if (!song) throw new AppError('song-unavailable')
    return song
  }

  async colours(song: Song): Promise<Colours> {
    const image = await this.#source.artwork(song.thumbnailUrl).catch(() => null)
    return (image && (await coloursFromArtwork(image))) ?? fallbackColours(song.videoId)
  }

  /** Songs for some words, or the one song behind a pasted link. Links don't use the allowance. */
  async search(spaceId: string, userId: string, text: string): Promise<Song[]> {
    const linked = videoIdFromLink(text)
    if (linked) return [await this.song(linked)]
    if (/^https?:\/\//i.test(text)) throw new AppError('bad-request', 'Only YouTube links work here.')

    const query = text.toLowerCase().replace(/\s+/g, ' ').trim()
    const cached = await this.#repository.findSearch(query, new Date(Date.now() - DAY_MS))
    if (cached) return cached
    if (!this.#source.canSearch) throw new AppError('search-off')
    const running = this.#searching.get(query)
    if (running) return running
    const search = this.#ask(spaceId, userId, query).finally(() => this.#searching.delete(query))
    this.#searching.set(query, search)
    return search
  }

  async #ask(spaceId: string, userId: string, query: string): Promise<Song[]> {
    // One at a time, or searches sent together would all see the same count.
    const use = await this.#counting.run('searches', () => this.#spend(spaceId, userId))
    try {
      const songs = await this.#source.search(query)
      await this.#repository.saveSearch(query, songs)
      return songs
    } catch (error) {
      if (error instanceof AppError && error.code === 'youtube-down') await this.#repository.forgetSearch(use)
      throw error
    }
  }

  async #spend(spaceId: string, userId: string): Promise<string> {
    const since = new Date(Date.now() - DAY_MS)
    const [bySpace, byPerson] = await Promise.all([
      this.#repository.countSearches(since, { spaceId }),
      this.#repository.countSearches(since, { userId }),
    ])
    if (byPerson >= this.#allowance.perPerson) {
      throw new AppError('search-limit', `You have used your ${this.#allowance.perPerson} searches for today. Pasting a YouTube link still works.`)
    }
    if (bySpace >= this.#allowance.perSpace) throw new AppError('search-limit')
    return this.#repository.recordSearch(spaceId, userId)
  }
}
