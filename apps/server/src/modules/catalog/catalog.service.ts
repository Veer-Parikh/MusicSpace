import { videoIdFromLink, type Song } from '@musicspace/contracts'
import { AppError } from '../../core/errors.ts'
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
  #searching = new Map<string, Promise<Song[]>>()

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

    const since = new Date(Date.now() - DAY_MS)
    const [bySpace, byPerson] = await Promise.all([
      this.#repository.countSearches(since, { spaceId }),
      this.#repository.countSearches(since, { userId }),
    ])
    if (byPerson >= this.#allowance.perPerson) {
      throw new AppError('search-limit', `You have used your ${this.#allowance.perPerson} searches for today. Pasting a YouTube link still works.`)
    }
    if (bySpace >= this.#allowance.perSpace) throw new AppError('search-limit')

    await this.#repository.recordSearch(spaceId, userId)
    const search = this.#source.search(query).finally(() => this.#searching.delete(query))
    this.#searching.set(query, search)
    const songs = await search
    await this.#repository.saveSearch(query, songs)
    return songs
  }
}
