import { addOrVote, sortQueue, toggleVote, type AddOutcome, type Entry, type EntryStatus, type Member, type PlaybackState, type SpaceView } from '@musicspace/contracts'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { HostActions, QueueActions, SpaceState } from '../queue/types.ts'
import { sampleArt } from './art.ts'
import { SAMPLES } from './samples.ts'

export interface DemoActions extends QueueActions, HostActions {
  vote(entryId: string, memberId?: string): void
  add(sampleId: string, memberId?: string): AddOutcome
  join(): void
  leave(): void
  setQueueLength(length: number): void
  burst(votes: number): void
  /** Simulated guests vote and add now and then. Returns a function that stops them. */
  startGuests(): () => void
}

export type DemoStore = StoreApi<SpaceState & DemoActions>

export const VISITOR_ID = 'visitor'

const GUESTS: readonly Omit<Member, 'isHost' | 'isConnected'>[] = [
  { id: 'g1', name: 'Asha Rao', colour: '#E4572E' },
  { id: 'g2', name: 'Rohan K', colour: '#F2C14E' },
  { id: 'g3', name: 'Mei Lin', colour: '#5B8E7D' },
  { id: 'g4', name: 'Jonah', colour: '#DD6E42' },
  { id: 'g5', name: 'आशा', colour: '#77ACA2' },
  { id: 'g6', name: 'Tomasz W', colour: '#E8C547' },
  { id: 'g7', name: 'Priya Shah', colour: '#C8553D' },
  { id: 'g8', name: 'Sam', colour: '#F0A868' },
]
const VISITOR: Member = { id: VISITOR_ID, name: 'You', colour: '#FFC46B', isHost: true, isConnected: true }
const STARTING_GUESTS = 4
const GUEST_PAUSE_MS = { shortest: 2000, longest: 5000 }
const ADD_CHANCE = 0.2

/** Small seeded generator (mulberry32), so a demo can be replayed exactly. */
function createRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface DemoOptions {
  seed?: number
  queueLength?: number
  name?: string
}

export function createDemoSpace({ seed = 7, queueLength = 12, name = 'Friday Night' }: DemoOptions = {}): DemoStore {
  const random = createRandom(seed)
  const pick = <T>(items: readonly T[]): T | undefined => items[Math.floor(random() * items.length)]
  let clock = 0
  let entryCount = 0
  let voteCount = 0

  const createEntry = (sampleId: string, addedBy: string, voterIds: readonly string[] = []): Entry => {
    const sample = SAMPLES.find((s) => s.id === sampleId)
    if (!sample) throw new Error(`Unknown sample ${sampleId}`)
    entryCount += 1
    clock += 1
    return {
      id: `entry-${entryCount}`,
      videoId: sample.id,
      title: sample.title,
      channel: sample.channel,
      thumbnailUrl: sampleArt(sample),
      durationSeconds: sample.durationSeconds,
      colours: sample.colours,
      addedBy,
      addedAt: clock,
      status: 'waiting',
      voterIds,
      finishedAt: null,
    }
  }

  const members: Member[] = [
    VISITOR,
    ...GUESTS.map((guest, i) => ({ ...guest, isHost: false, isConnected: i < STARTING_GUESTS })),
  ]
  const guestIds = GUESTS.map((guest) => guest.id)
  // Vote counts fall away down the queue with ties, so a single vote is enough to change places.
  const seedVotes = (place: number): string[] => guestIds.slice(0, Math.max(0, 5 - Math.floor(place / 2)))
  const seedEntries = (length: number): Entry[] =>
    SAMPLES.slice(1, length + 1).map((sample, i) => createEntry(sample.id, guestIds[i % STARTING_GUESTS] ?? VISITOR_ID, seedVotes(i)))

  const first: Entry = { ...createEntry('s01', 'g1'), status: 'playing' }

  return createStore<SpaceState & DemoActions>((set, get) => {
    const derive = (space: SpaceView) => ({
      space,
      queue: sortQueue(space.entries),
      current: space.entries.find((entry) => entry.id === space.currentEntryId) ?? null,
    })
    const update = (change: Partial<SpaceView>) => set(derive({ ...get().space, ...change }))

    const start = (entryId: string | undefined, endAs: EntryStatus) => {
      const { space } = get()
      const playback: PlaybackState = entryId ? 'playing' : 'idle'
      update({
        entries: space.entries.map((entry) => {
          if (entry.id === entryId) return { ...entry, status: 'playing' }
          return entry.id === space.currentEntryId ? { ...entry, status: endAs, finishedAt: ++clock } : entry
        }),
        currentEntryId: entryId ?? null,
        playback,
      })
    }

    const guestTurn = () => {
      const { space, queue, vote, add } = get()
      const guest = pick(space.members.filter((m) => m.id !== VISITOR_ID && m.isConnected))
      if (!guest) return
      const sample = pick(SAMPLES.filter((s) => !space.entries.some((e) => e.videoId === s.id && (e.status === 'waiting' || e.status === 'playing'))))
      if (sample && queue.length < 20 && random() < ADD_CHANCE) add(sample.id, guest.id)
      else {
        const target = pick(queue)
        if (target) vote(target.id, guest.id)
      }
    }

    return {
      ...derive({
        code: 'QJW7UP',
        name,
        entries: [first, ...seedEntries(queueLength)],
        currentEntryId: first.id,
        playback: 'playing',
        members,
      }),
      lastVote: null,

      vote(entryId, memberId = VISITOR_ID) {
        voteCount += 1
        set({
          ...derive({ ...get().space, entries: toggleVote(get().space.entries, entryId, memberId) }),
          lastVote: { entryId, memberId, count: voteCount },
        })
      },
      add(sampleId, memberId = VISITOR_ID) {
        const { entries, outcome } = addOrVote(get().space.entries, createEntry(sampleId, memberId), memberId)
        update({ entries })
        if (get().space.playback === 'idle') start(get().queue[0]?.id, 'played')
        return outcome
      },
      remove: (entryId) => update({ entries: get().space.entries.filter((e) => e.id !== entryId || e.status !== 'waiting') }),
      skip: () => start(get().queue[0]?.id, 'skipped'),
      playNow: (entryId) => start(entryId, 'skipped'),
      togglePlay() {
        const { playback } = get().space
        if (playback !== 'idle') update({ playback: playback === 'playing' ? 'paused' : 'playing' })
      },
      join() {
        const next = get().space.members.find((m) => !m.isConnected)
        if (next) update({ members: get().space.members.map((m) => (m.id === next.id ? { ...m, isConnected: true } : m)) })
      },
      leave() {
        const last = get().space.members.findLast((m) => m.isConnected && m.id !== VISITOR_ID)
        if (last) update({ members: get().space.members.map((m) => (m.id === last.id ? { ...m, isConnected: false } : m)) })
      },
      setQueueLength: (length) =>
        update({ entries: [...get().space.entries.filter((e) => e.status !== 'waiting'), ...seedEntries(length)] }),
      burst(votes) {
        for (let i = 0; i < votes; i++) {
          const target = pick(get().queue)
          const guest = pick(guestIds)
          if (target && guest) get().vote(target.id, guest)
        }
      },
      startGuests() {
        let timer: ReturnType<typeof setTimeout>
        const schedule = () => {
          const wait = GUEST_PAUSE_MS.shortest + random() * (GUEST_PAUSE_MS.longest - GUEST_PAUSE_MS.shortest)
          timer = setTimeout(() => {
            guestTurn()
            schedule()
          }, wait)
        }
        schedule()
        return () => clearTimeout(timer)
      },
    }
  })
}
