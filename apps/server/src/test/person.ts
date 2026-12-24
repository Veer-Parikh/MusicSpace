import { randomUUID } from 'node:crypto'
import {
  applyPatch,
  type AddSongResponse,
  type ApiError,
  type ClientEvents,
  type PlaybackClock,
  type Reply,
  type ServerEvents,
  type SpaceClosedReason,
  type SpaceSnapshot,
  type SpeakerKind,
  type StartSpeaker,
} from '@musicspace/contracts'
import { io, type Socket } from 'socket.io-client'

export const WEB_URL = 'http://web.test'

export interface Answer<T = unknown> {
  status: number
  body: T
  error?: ApiError
}

/** Someone using the app in a test: a browser with its own cookies, and maybe an open tab. */
export class Person {
  readonly #url: string
  #cookies = new Map<string, string>()

  constructor(url: string) {
    this.#url = url
  }

  get cookie(): string {
    return [...this.#cookies].map(([name, value]) => `${name}=${value}`).join('; ')
  }

  async send<T = unknown>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Answer<T>> {
    const response = await fetch(this.#url + path, {
      method,
      headers: { origin: WEB_URL, cookie: this.cookie, ...(body !== undefined && { 'content-type': 'application/json' }), ...headers },
      ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    })
    for (const line of response.headers.getSetCookie()) {
      const [pair = ''] = line.split(';')
      const split = pair.indexOf('=')
      if (/max-age=0/i.test(line)) this.#cookies.delete(pair.slice(0, split))
      else this.#cookies.set(pair.slice(0, split), pair.slice(split + 1))
    }
    const text = await response.text()
    const parsed = (text && JSON.parse(text)) as T & { error?: ApiError }
    return { status: response.status, body: parsed, ...(parsed && parsed.error && { error: parsed.error }) }
  }

  async becomeGuest(): Promise<void> {
    await this.send('POST', '/api/auth/sign-in/anonymous', {})
  }

  async register(name: string, email = `${name.toLowerCase()}@example.test`, password = 'correct-horse'): Promise<Answer> {
    return this.send('POST', '/api/auth/sign-up/email', { name, email, password })
  }

  async createSpace(name = 'Friday night'): Promise<string> {
    return (await this.send<{ code: string }>('POST', '/api/spaces', { name })).body.code
  }

  join(code: string, name: string): Promise<Answer> {
    return this.send('POST', `/api/spaces/${code}/join`, { name })
  }

  add(code: string, videoId: string): Promise<Answer<AddSongResponse>> {
    return this.send('POST', `/api/spaces/${code}/entries`, { videoId })
  }

  vote(code: string, entryId: string): Promise<Answer> {
    return this.send('PUT', `/api/spaces/${code}/entries/${entryId}/vote`)
  }

  unvote(code: string, entryId: string): Promise<Answer> {
    return this.send('DELETE', `/api/spaces/${code}/entries/${entryId}/vote`)
  }

  playback(code: string, action: string, body: unknown = {}): Promise<Answer> {
    return this.send('POST', `/api/spaces/${code}/playback/${action}`, body)
  }

  async open(code: string): Promise<Tab> {
    const tab = new Tab(this.#url, this.cookie)
    await tab.open(code)
    return tab
  }

  /** Connects without opening a space, to see it refused. */
  tab(origin = WEB_URL): Tab {
    return new Tab(this.#url, this.cookie, origin)
  }
}

/** An open page. It keeps its copy of the space up to date the way the web app does. */
export class Tab {
  static readonly all = new Set<Tab>()
  readonly screenId = randomUUID()
  readonly socket: Socket<ServerEvents, ClientEvents>
  #snapshot: SpaceSnapshot | null = null
  missedPatches = 0
  closed: SpaceClosedReason | null = null
  stopped = 0
  reloads = 0

  constructor(url: string, cookie: string, origin = WEB_URL) {
    this.socket = io(url, { extraHeaders: { cookie, origin }, transports: ['websocket'], forceNew: true, reconnection: false })
    this.socket.on('space:patch', (patch) => {
      if (!this.#snapshot || patch.revision <= this.#snapshot.revision) return
      const next = applyPatch(this.#snapshot, patch)
      if (next) this.#snapshot = next
      else this.missedPatches += 1
    })
    this.socket.on('space:clock', (clock) => {
      if (this.#snapshot) this.#snapshot = { ...this.#snapshot, clock }
    })
    this.socket.on('space:closed', (reason) => (this.closed = reason))
    this.socket.on('speaker:stopped', () => (this.stopped += 1))
    this.socket.on('speaker:reload', () => (this.reloads += 1))
    Tab.all.add(this)
  }

  get snapshot(): SpaceSnapshot {
    if (!this.#snapshot) throw new Error('This tab has not opened a space')
    return this.#snapshot
  }

  get clock(): PlaybackClock {
    return this.snapshot.clock
  }

  get waiting(): string[] {
    return this.snapshot.space.entries.filter((entry) => entry.status === 'waiting').map((entry) => entry.title)
  }

  entry(title: string) {
    const entry = this.snapshot.space.entries.find((e) => e.title === title)
    if (!entry) throw new Error(`${title} is not in this space`)
    return entry
  }

  /** The song that is playing or paused. */
  get current(): string | null {
    const { entries, currentEntryId } = this.snapshot.space
    return entries.find((entry) => entry.id === currentEntryId)?.title ?? null
  }

  async tryOpen(code: string): Promise<Reply<SpaceSnapshot>> {
    // Use the same acknowledgement window as SpaceSession when 50 people join at once.
    return this.socket.timeout(10_000).emitWithAck('space:open', { code })
  }

  async open(code: string): Promise<void> {
    const reply = await this.tryOpen(code)
    if (!reply.ok) throw new Error(reply.error.message)
    this.#snapshot = reply.value
  }

  async speak(kind: SpeakerKind, how: Partial<StartSpeaker> = {}): Promise<Reply<PlaybackClock>> {
    return this.socket.timeout(3000).emitWithAck('speaker:start', { kind, screenId: this.screenId, isVisible: true, isResuming: false, ...how })
  }

  show(isVisible: boolean): void {
    this.socket.emit('speaker:visibility', { isVisible })
  }

  report(positionSeconds: number, state: 'playing' | 'paused' | 'stalled' = 'playing'): void {
    const entryId = this.clock.entryId
    if (entryId) this.socket.emit('speaker:report', { entryId, state, positionSeconds })
  }

  ended(entryId = this.clock.entryId): void {
    if (entryId) this.socket.emit('speaker:ended', { entryId })
  }

  failed(code: number): void {
    const entryId = this.clock.entryId
    if (entryId) this.socket.emit('speaker:failed', { entryId, code })
  }

  close(): void {
    this.socket.disconnect()
    Tab.all.delete(this)
  }
}
