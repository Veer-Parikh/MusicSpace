import {
  applyPatch,
  LEAD_GRACE_MS,
  sortQueue,
  type AddOutcome,
  type ApiError,
  type ClientEvents,
  type ErrorCode,
  type Entry,
  type ServerEvents,
  type SpaceClosedReason,
  type SpacePatch,
  type SpaceSnapshot,
  type SpeakerKind,
  type SpeakerReport,
  type StartSpeaker,
} from '@musicspace/contracts'
import type { Socket } from 'socket.io-client'
import { createStore, type StoreApi } from 'zustand/vanilla'
import { messageOf } from '@/lib/request.ts'
import type { SpaceState, VotePulse } from '../queue/types.ts'
import type { SpaceApi } from './space-api.ts'

export type LiveSocket = Socket<ServerEvents, ClientEvents>

export interface LiveSpace extends SpaceState {
  viewerId: string
  isHost: boolean
  clock: SpaceSnapshot['clock']
  /** When the clock arrived, on this device's own clock. */
  clockAt: number
  /** This device sets the time for everyone else. */
  isLead: boolean
}

export interface SessionState {
  /** Null until the space has opened. Stays on screen through a lost connection. */
  live: LiveSpace | null
  /** The space is up to date here, and the server knows this device's speaker if it is one. */
  isConnected: boolean
  /** The connection has been away for longer than the room waits for a lead. */
  isCutOff: boolean
  /** Why the space could not be opened. */
  refusal: Pick<ApiError, 'code' | 'message'> | null
  closed: SpaceClosedReason | null
  /** This device's own speaker, if it is one. */
  speaker: SpeakerKind | null
  /** The page is on screen, and so is most of the player if there is one. */
  isVisible: boolean
  /** Rises when the server asks the player to load its song again. */
  reloads: number
  /** Something to tell this person. `id` rises, so the same words twice are still news. */
  message: { id: number; text: string } | null
}

/** The server had a bad moment, or wants us to slow down. Anything else is a real answer. */
const PASSING: ReadonlySet<string> = new Set<ErrorCode>(['server-error', 'too-many-requests'])
const RETRY_MS = 5000

const createScreenId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')

interface WantedVote {
  wanted: boolean
  isSending: boolean
}

/**
 * One device's connection to one space. It keeps a copy of the space, shows
 * votes before the server confirms them, and catches up after a dropped connection.
 */
export class SpaceSession {
  readonly store: StoreApi<SessionState>
  readonly api: SpaceApi
  readonly #code: string
  readonly #socket: LiveSocket
  readonly #now: () => number
  #snapshot: SpaceSnapshot | null = null
  #clockAt = 0
  #isOpening = false
  /** Changes that arrive while the space is still opening. */
  #early: SpacePatch[] = []
  #votes = new Map<string, WantedVote>()
  #lastVote: VotePulse | null = null
  #messageCount = 0
  readonly #screenId = createScreenId()
  #isPageVisible = true
  #isPlayerInView = true
  /** The server knows this speaker, so starting it again is only catching up. */
  #hasStarted = false
  /** The connection on which this device last became a speaker. It leads if the clock names this one. */
  #speakerId: string | undefined
  /** The song that this device's player last got going as the lead. */
  #begunEntryId: string | null = null
  #cutOff: ReturnType<typeof setTimeout> | undefined
  #retry: ReturnType<typeof setTimeout> | undefined

  constructor(code: string, socket: LiveSocket, api: SpaceApi, now: () => number = () => performance.now()) {
    this.#code = code
    this.#socket = socket
    this.api = api
    this.#now = now
    this.store = createStore<SessionState>(() => ({
      live: null,
      isConnected: false,
      isCutOff: false,
      refusal: null,
      closed: null,
      speaker: null,
      isVisible: true,
      reloads: 0,
      message: null,
    }))
    socket.on('connect', () => void this.#open())
    socket.on('disconnect', () => {
      this.store.setState({ isConnected: false })
      this.#cutOff ??= setTimeout(() => this.store.setState({ isCutOff: true }), LEAD_GRACE_MS)
    })
    socket.on('connect_error', (error) => {
      if (error.message === 'not-signed-in') this.#refuse({ code: 'not-signed-in', message: 'Join this space first.' })
      // The library tries again by itself, except when the server turned us away.
      else if (!socket.active) this.#tryLater(() => socket.connect())
    })
    socket.on('space:patch', (patch) => this.#receive(patch))
    socket.on('space:clock', (clock) => {
      if (!this.#snapshot) return
      this.#snapshot = { ...this.#snapshot, clock }
      this.#clockAt = this.#now()
      this.#show()
    })
    socket.on('space:closed', (closed) => {
      this.store.setState({ closed, speaker: null })
      socket.disconnect()
    })
    socket.on('speaker:stopped', () => {
      this.store.setState({ speaker: null })
      this.say('Another screen is playing the music now.')
    })
    socket.on('speaker:reload', () => this.store.setState(({ reloads }) => ({ reloads: reloads + 1 })))
  }

  connect(): void {
    this.#socket.connect()
  }

  disconnect(): void {
    clearTimeout(this.#retry)
    this.#socket.disconnect()
    this.#stopCutOff()
  }

  say(text: string): void {
    this.store.setState({ message: { id: ++this.#messageCount, text } })
  }

  /** Runs something the person asked for, and tells them if it doesn't work. */
  async attempt(work: () => Promise<unknown>): Promise<boolean> {
    try {
      await work()
      return true
    } catch (error) {
      this.say(messageOf(error))
      return false
    }
  }

  // ── Queue ─────────────────────────────────────────────────────────────────

  /** Votes, or takes a vote back. It shows straight away and is undone if the server refuses. */
  readonly vote = (entryId: string): void => {
    const entry = this.store.getState().live?.queue.find((e) => e.id === entryId)
    const viewerId = this.#snapshot?.viewerId
    if (!entry || !viewerId) return
    const wanted = !entry.voterIds.includes(viewerId)
    const vote = this.#votes.get(entryId)
    if (vote) vote.wanted = wanted
    else this.#votes.set(entryId, { wanted, isSending: false })
    this.#show()
    void this.#sendVote(entryId)
  }

  readonly remove = (entryId: string): void => void this.attempt(() => this.api.remove(entryId))

  readonly add = async (videoId: string): Promise<AddOutcome> => (await this.api.add(videoId)).outcome

  // ── Host ──────────────────────────────────────────────────────────────────

  readonly skip = (): void => {
    const ending = this.#snapshot?.space.currentEntryId
    if (ending) void this.attempt(() => this.api.skip(ending))
  }

  readonly playNow = (entryId: string): void =>
    void this.attempt(() => this.api.playNow(entryId, this.#snapshot?.space.currentEntryId ?? null))

  readonly togglePlay = (): void =>
    void this.attempt(() => (this.#snapshot?.space.playback === 'paused' ? this.api.resume() : this.api.pause()))

  // ── Speaker ───────────────────────────────────────────────────────────────

  async startSpeaker(kind: SpeakerKind): Promise<void> {
    this.#hasStarted = false
    this.store.setState({ speaker: kind })
    await this.#announceSpeaker()
  }

  stopSpeaker(): void {
    this.store.setState({ speaker: null })
    if (this.#socket.connected) this.#socket.emit('speaker:stop')
  }

  setPageVisible(isVisible: boolean): void {
    this.#isPageVisible = isVisible
    this.#updateVisible()
  }

  /** For a player to say while it is on the page. */
  setPlayerInView(isInView: boolean): void {
    this.#isPlayerInView = isInView
    this.#updateVisible()
  }

  /** For a player to say when it is taken off the page. */
  playerRemoved(): void {
    this.#begunEntryId = null
    this.setPlayerInView(true)
  }

  #updateVisible(): void {
    const isVisible = this.#isPageVisible && this.#isPlayerInView
    if (this.store.getState().isVisible === isVisible) return
    this.store.setState({ isVisible })
    if (this.#socket.connected && this.store.getState().speaker) this.#socket.emit('speaker:visibility', { isVisible })
  }

  // The socket keeps unsent events for later. An old position is worse than none, so check first.
  report(report: SpeakerReport): void {
    if (report.state === 'playing') this.#begunEntryId = report.entryId
    if (this.store.getState().isConnected) this.#socket.emit('speaker:report', report)
  }

  ended(entryId: string): void {
    if (this.store.getState().isConnected) this.#socket.emit('speaker:ended', { entryId })
  }

  failed(entryId: string, code: number): void {
    if (this.store.getState().isConnected) this.#socket.emit('speaker:failed', { entryId, code })
  }

  // ── Keeping up ────────────────────────────────────────────────────────────

  async #open(): Promise<void> {
    if (this.#isOpening) return
    this.#isOpening = true
    this.#early = []
    const connectionId = this.#socket.id
    const playingEntryId = this.#stillPlaying()
    try {
      const reply = await this.#socket.timeout(10_000).emitWithAck('space:open', { code: this.#code })
      if (!reply.ok) {
        if (PASSING.has(reply.error.code)) this.#tryLater(() => void this.#open())
        else this.#refuse(reply.error)
        return
      }
      this.#snapshot = reply.value
      this.#clockAt = this.#now()
      for (const [entryId, vote] of this.#votes) if (!vote.isSending) this.#votes.delete(entryId)
      this.#isOpening = false
      for (const patch of this.#early) this.#receive(patch)
      this.#show()
      // Until the server knows this speaker again, its player carries on by itself.
      // Told the news any earlier, it would take itself for a follower and pause.
      if (this.store.getState().speaker) await this.#announceSpeaker(playingEntryId)
      if (this.#socket.id !== connectionId) return
      this.#stopCutOff()
      this.store.setState({ isConnected: true, isCutOff: false, refusal: null })
    } catch {
      // No answer in time. Start again with a new connection.
      if (this.#socket.connected) this.#socket.disconnect().connect()
    } finally {
      this.#isOpening = false
    }
  }

  #receive(patch: SpacePatch): void {
    if (this.#isOpening || !this.#snapshot) {
      this.#early.push(patch)
      return
    }
    const next = applyPatch(this.#snapshot, patch)
    if (!next) {
      void this.#open()
      return
    }
    this.#snapshot = next
    for (const { id } of patch.entries ?? []) if (this.#votes.get(id)?.isSending === false) this.#votes.delete(id)
    this.#show()
  }

  /** The song that has kept going here since this device last led, whatever happened to its connection. */
  #stillPlaying(): string | null {
    const { live } = this.store.getState()
    return live?.isLead && live.clock.state === 'playing' ? this.#begunEntryId : null
  }

  async #announceSpeaker(playingEntryId: string | null = null): Promise<void> {
    const { speaker: kind, isVisible } = this.store.getState()
    if (!kind || !this.#socket.connected) return
    const start: StartSpeaker = { kind, isVisible, screenId: this.#screenId, isResuming: this.#hasStarted, playingEntryId }
    this.#speakerId = this.#socket.id
    try {
      const reply = await this.#socket.timeout(10_000).emitWithAck('speaker:start', start)
      if (!reply.ok) {
        this.store.setState({ speaker: null })
        this.say(reply.error.message)
        return
      }
      this.#hasStarted = true
      const isVisibleNow = this.store.getState().isVisible
      if (isVisibleNow !== isVisible) this.#socket.emit('speaker:visibility', { isVisible: isVisibleNow })
    } catch {
      // The connection dropped. Opening the space again starts the speaker again.
    }
  }

  /** Sends one vote at a time per song, so quick taps can't arrive in the wrong order. */
  async #sendVote(entryId: string): Promise<void> {
    const vote = this.#votes.get(entryId)
    if (!vote || vote.isSending) return
    vote.isSending = true
    let sent: boolean | null = null
    try {
      while (sent !== vote.wanted) {
        sent = vote.wanted
        await this.api.setVote(entryId, sent)
      }
      vote.isSending = false
      // Keep showing it until the change itself arrives, unless it already has.
      const entry = this.#snapshot?.space.entries.find((e) => e.id === entryId)
      if (!entry || entry.voterIds.includes(this.#snapshot?.viewerId ?? '') === sent) this.#votes.delete(entryId)
    } catch (error) {
      this.#votes.delete(entryId)
      this.say(messageOf(error))
    }
    this.#show()
  }

  #stopCutOff(): void {
    clearTimeout(this.#cutOff)
    this.#cutOff = undefined
  }

  #tryLater(work: () => void): void {
    clearTimeout(this.#retry)
    this.#retry = setTimeout(work, RETRY_MS)
  }

  #refuse(refusal: NonNullable<SessionState['refusal']>): void {
    this.store.setState({ refusal, speaker: null })
    this.#socket.disconnect()
  }

  #withOwnVotes(entries: readonly Entry[], viewerId: string): readonly Entry[] {
    if (this.#votes.size === 0) return entries
    return entries.map((entry) => {
      const vote = this.#votes.get(entry.id)
      if (!vote || entry.voterIds.includes(viewerId) === vote.wanted) return entry
      return { ...entry, voterIds: vote.wanted ? [...entry.voterIds, viewerId] : entry.voterIds.filter((id) => id !== viewerId) }
    })
  }

  #show(): void {
    if (!this.#snapshot) return
    const { space, viewerId, isHost, clock } = this.#snapshot
    const before = this.store.getState().live
    const entries = this.#withOwnVotes(space.entries, viewerId)
    this.#noticeVotes(before?.space.entries, entries)
    const isSameQueue = before?.space.entries === entries
    this.store.setState({
      live: {
        space: { ...space, entries },
        queue: isSameQueue ? before.queue : sortQueue(entries),
        current: entries.find((entry) => entry.id === space.currentEntryId) ?? null,
        lastVote: this.#lastVote,
        viewerId,
        isHost,
        clock,
        clockAt: this.#clockAt,
        isLead: clock.lead !== null && clock.lead.speakerId === this.#speakerId,
      },
    })
  }

  /** Finds a new vote, so its record can lift and its lamp can flash. */
  #noticeVotes(before: readonly Entry[] | undefined, after: readonly Entry[]): void {
    if (!before || before === after) return
    const earlier = new Map(before.map((entry) => [entry.id, entry.voterIds]))
    for (const entry of after) {
      const voterIds = earlier.get(entry.id)
      if (!voterIds || voterIds === entry.voterIds) continue
      const memberId = entry.voterIds.find((id) => !voterIds.includes(id))
      if (memberId) this.#lastVote = { entryId: entry.id, memberId, count: (this.#lastVote?.count ?? 0) + 1 }
    }
  }
}
