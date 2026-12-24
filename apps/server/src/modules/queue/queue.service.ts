import { LIMITS, sortQueue, type AddSongResponse, type EntryStatus } from '@musicspace/contracts'
import { AppError } from '../../core/errors.ts'
import type { Viewer } from '../auth/viewer.ts'
import type { CatalogService } from '../catalog/catalog.service.ts'
import type { SpaceChange, SpaceChanges } from '../spaces/space-changes.ts'
import { toEntryView } from '../spaces/space-view.ts'
import type { SpacesService } from '../spaces/spaces.service.ts'
import type { QueueRepository } from './queue.repository.ts'

export class QueueService {
  readonly #repository: QueueRepository
  readonly #spaces: SpacesService
  readonly #changes: SpaceChanges
  readonly #catalog: CatalogService

  constructor(repository: QueueRepository, spaces: SpacesService, changes: SpaceChanges, catalog: CatalogService) {
    this.#repository = repository
    this.#spaces = spaces
    this.#changes = changes
    this.#catalog = catalog
  }

  /** Adds a song, or votes for it when it is already waiting. */
  async add(code: string, viewer: Viewer, videoId: string): Promise<AddSongResponse> {
    const { space, member, isHost } = await this.#spaces.access(code, viewer)
    // Ask YouTube before locking the space, so a slow answer holds nobody up.
    const song = await this.#catalog.song(videoId)
    if (song.isLive) throw new AppError('song-is-live')
    if (!isHost && song.durationSeconds !== null && song.durationSeconds > LIMITS.guestSongSeconds) throw new AppError('song-too-long')
    const colours = await this.#catalog.colours(song)

    return this.#changes.run(space.id, async (change) => {
      await this.#spaces.checkStillInside(change, member.id)
      const waiting = await this.#repository.listWaiting(change.tx, space.id)
      const same = waiting.find((entry) => entry.videoId === videoId)
      if (same) {
        if (same.votes.some((vote) => vote.memberId === member.id)) return { outcome: 'already-voted', entryId: same.id }
        await this.#vote(change, same.id, member.id, true)
        return { outcome: 'voted', entryId: same.id }
      }
      if (waiting.length >= LIMITS.waitingSongs) throw new AppError('queue-full')
      if (!isHost && waiting.filter((entry) => entry.addedById === member.id).length >= LIMITS.guestWaitingSongs) {
        throw new AppError('too-many-songs')
      }
      await change.touch()
      const entry = await this.#repository.add(change.tx, space.id, member.id, song, colours, change.now)
      change.showEntries(toEntryView(entry))
      return { outcome: 'added', entryId: entry.id }
    })
  }

  async setVote(code: string, viewer: Viewer, entryId: string, wanted: boolean): Promise<void> {
    const { space, member } = await this.#spaces.access(code, viewer)
    await this.#changes.run(space.id, async (change) => {
      const entry = await this.#repository.find(change.tx, space.id, entryId)
      if (!entry) throw new AppError('not-found', 'That song is no longer in the queue.')
      if (entry.status !== 'waiting') throw new AppError('song-not-waiting')
      if (entry.votes.some((vote) => vote.memberId === member.id) !== wanted) await this.#vote(change, entryId, member.id, wanted)
    })
  }

  /** Hosts can remove any waiting song, guests their own. */
  async remove(code: string, viewer: Viewer, entryId: string): Promise<void> {
    const { space, member, isHost } = await this.#spaces.access(code, viewer)
    await this.#changes.run(space.id, async (change) => {
      const entry = await this.#repository.find(change.tx, space.id, entryId)
      if (!entry) return
      if (!isHost && entry.addedById !== member.id) throw new AppError('not-allowed', 'You can only remove songs you added.')
      if (entry.status !== 'waiting') throw new AppError('song-not-waiting')
      await change.touch()
      await this.#repository.delete(change.tx, [entryId])
      change.hideEntries(entryId)
    })
  }

  /** The host's answer to an old queue: keep it. */
  async keep(code: string, viewer: Viewer): Promise<void> {
    const { space } = await this.#spaces.hostAccess(code, viewer)
    await this.#changes.run(space.id, async (change) => change.set({ isOldQueue: false, lastActiveAt: change.now }))
  }

  /** Empties the queue and stops the song. The group counts as fully remote until a room speaker starts. */
  async clear(code: string, viewer: Viewer): Promise<void> {
    const { space } = await this.#spaces.hostAccess(code, viewer)
    await this.#changes.run(space.id, async (change) => {
      const ids = await this.#repository.listOpenIds(change.tx, space.id)
      await this.#repository.delete(change.tx, ids)
      change.hideEntries(...ids)
      change.set({
        currentEntryId: null,
        playback: 'idle',
        positionSeconds: 0,
        positionAt: change.now,
        isFullyRemote: true,
        isOldQueue: false,
        lastActiveAt: change.now,
      })
    })
  }

  /** The song that plays next, if any is waiting. */
  async nextUp(change: SpaceChange): Promise<string | null> {
    const waiting = await this.#repository.listWaiting(change.tx, change.space.id)
    return sortQueue(waiting.map(toEntryView))[0]?.id ?? null
  }

  async isWaiting(change: SpaceChange, entryId: string): Promise<boolean> {
    return (await this.#repository.find(change.tx, change.space.id, entryId))?.status === 'waiting'
  }

  async duration(change: SpaceChange, entryId: string): Promise<number | null> {
    return (await this.#repository.find(change.tx, change.space.id, entryId))?.durationSeconds ?? null
  }

  /** Marks one song as finished and another as playing, inside a change. */
  async replaceCurrent(change: SpaceChange, nextId: string | null, endAs: Exclude<EntryStatus, 'waiting' | 'playing'>): Promise<void> {
    const { tx, space, now } = change
    if (space.currentEntryId) change.showEntries(toEntryView(await this.#repository.setStatus(tx, space.currentEntryId, endAs, now)))
    if (nextId) change.showEntries(toEntryView(await this.#repository.setStatus(tx, nextId, 'playing')))
    const old = await this.#repository.listForgettable(tx, space.id)
    await this.#repository.delete(tx, old)
    change.hideEntries(...old)
    change.set({ currentEntryId: nextId })
  }

  async #vote(change: SpaceChange, entryId: string, memberId: string, wanted: boolean): Promise<void> {
    await change.touch()
    await this.#repository.setVote(change.tx, entryId, memberId, wanted)
    const entry = await this.#repository.find(change.tx, change.space.id, entryId)
    if (entry) change.showEntries(toEntryView(entry))
  }
}
