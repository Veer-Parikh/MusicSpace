import { randomUUID } from 'node:crypto'
import type { Server as HttpServer } from 'node:http'
import {
  LIMITS,
  openSpaceSchema,
  songEndedSchema,
  songFailedSchema,
  speakerReportSchema,
  startSpeakerSchema,
  visibilitySchema,
  type ClientEvents,
  type Reply,
  type ServerEvents,
} from '@musicspace/contracts'
import type { Logger } from 'pino'
import { Server, type Socket } from 'socket.io'
import type { z } from 'zod'
import { describeError } from '../../core/describe-error.ts'
import { AppError, UnknownCodeError } from '../../core/errors.ts'
import { memberRoom, type LiveChannel } from '../../core/live-channel.ts'
import { RateLimiter } from '../../core/rate-limiter.ts'
import type { FindViewer, Viewer } from '../auth/viewer.ts'
import type { PlaybackService } from '../playback/playback.service.ts'
import type { Access, SpacesService } from '../spaces/spaces.service.ts'
import type { Presence } from './presence.ts'

/** A reloaded page is back within this time, so the lamp doesn't flicker. */
const DARK_AFTER_MS = 4000

interface SocketData {
  viewer: Viewer
  access: Access | null
}
type LiveSocket = Socket<ClientEvents, ServerEvents, Record<string, never>, SocketData>

interface Dependencies {
  webOrigin: string
  findViewer: FindViewer
  spaces: SpacesService
  playback: PlaybackService
  presence: Presence
  live: LiveChannel
  logger: Logger
}

/** Over the live connection an unknown code looks the same as a space you haven't joined, so it can't be used to guess codes. */
const hideUnknownCode = (error: unknown): never => {
  throw error instanceof UnknownCodeError ? new AppError('not-a-member') : error
}

/** Connects browsers to a space: who is here, what changed, and what the speakers say. */
export function createGateway(http: HttpServer, dependencies: Dependencies): Server {
  const { webOrigin, findViewer, spaces, playback, presence, live, logger } = dependencies
  const io = new Server<ClientEvents, ServerEvents, Record<string, never>, SocketData>(http, {
    cors: { origin: webOrigin, credentials: true },
    // Browsers don't apply CORS to websockets, so check where the page came from here.
    allowRequest: (request, decide) => decide(null, request.headers.origin === webOrigin),
    maxHttpBufferSize: 10_000,
    // A phone or screen that loses its connection without a word is noticed within 9 seconds.
    pingInterval: 5_000,
    pingTimeout: 4_000,
  })
  live.attach(io)
  const opening = new RateLimiter(30, 60_000)
  const speaking = new RateLimiter(60, 60_000)
  const leaving = new Set<NodeJS.Timeout>()

  io.use((socket, next) => {
    findViewer(socket.handshake.headers).then(
      (viewer) => {
        if (!viewer) return next(new Error('not-signed-in'))
        socket.data = { viewer, access: null }
        next()
      },
      () => next(new Error('server-error')),
    )
  })

  io.on('connection', (socket: LiveSocket) => {
    /** Checks what a browser sent, runs the handler, and reports any failure in the usual shape. */
    const handle =
      <Schema extends z.ZodType, Result>(schema: Schema, work: (body: z.output<Schema>) => Promise<Result> | Result) =>
      async (body: unknown, reply?: (result: Reply<Result>) => void) => {
        const answer = typeof reply === 'function' ? reply : undefined
        try {
          const value = await work(schema.parse(body))
          answer?.({ ok: true, value })
        } catch (error) {
          const requestId = randomUUID()
          const { status, body: described } = describeError(error, requestId)
          if (status >= 500) logger.error({ error, requestId }, 'A live event failed')
          answer?.({ ok: false, error: described.error })
        }
      }
    const opened = (): Access => {
      if (!socket.data.access) throw new AppError('not-a-member')
      return socket.data.access
    }

    const leaveSpace = async (isGone: boolean): Promise<void> => {
      const access = socket.data.access
      if (!access) return
      socket.data.access = null
      const { space, member } = access
      await playback.stopSpeaker(space.id, socket.id, { isGone })
      const timer = setTimeout(() => {
        leaving.delete(timer)
        if (!presence.remove(space.id, member.id, socket.id)) return
        spaces.showPresence(space.id, member.id).catch((error: unknown) => {
          if (!(error instanceof AppError)) logger.error({ error }, 'Could not update who is here')
        })
      }, DARK_AFTER_MS)
      leaving.add(timer)
    }

    socket.on(
      'space:open',
      handle(openSpaceSchema, async ({ code }) => {
        opening.take(socket.data.viewer.userId)
        const access = await spaces.access(code, socket.data.viewer).catch(hideUnknownCode)
        const { space, member, isHost } = access
        if (socket.data.access && socket.data.access.space.id !== space.id) await leaveSpace(false)
        // Nobody would ever clear up after a browser that has already gone.
        if (!socket.connected) throw new AppError('bad-request')
        const isHere = presence.has(space.id, member.id)
        if (!isHere && !isHost && presence.count(space.id) >= LIMITS.connectedPeople) throw new AppError('space-full')
        socket.data.access = access
        const hasArrived = presence.add(space.id, member.id, socket.id)
        // Listen before reading, so no change can fall between the two.
        await socket.join([space.id, memberRoom(member.id)])
        if (hasArrived) await spaces.showPresence(space.id, member.id)
        const fresh = await spaces.access(code, socket.data.viewer)
        return {
          revision: fresh.space.revision,
          viewerId: member.id,
          isHost,
          space: await spaces.view(fresh.space, member.id),
          clock: playback.clock(fresh.space),
        }
      }),
    )
    socket.on('speaker:start', handle(startSpeakerSchema, (body) => {
      speaking.take(socket.data.viewer.userId)
      return playback.startSpeaker(opened(), socket, body)
    }))
    socket.on('speaker:stop', () => {
      const access = socket.data.access
      if (access) playback.stopSpeaker(access.space.id, socket.id, { isGone: false }).catch((error: unknown) => logger.error({ error }, 'Could not stop a speaker'))
    })
    socket.on('speaker:visibility', handle(visibilitySchema, ({ isVisible }) => {
      speaking.take(socket.data.viewer.userId)
      return playback.setVisible(opened().space.id, socket.id, isVisible)
    }))
    socket.on('speaker:report', handle(speakerReportSchema, (report) => playback.report(opened().space.id, socket.id, report)))
    socket.on('speaker:ended', handle(songEndedSchema, ({ entryId }) => playback.ended(opened().space.id, socket.id, entryId)))
    socket.on('speaker:failed', handle(songFailedSchema, ({ entryId, code }) => playback.failed(opened().space.id, socket.id, entryId, code)))
    socket.on('disconnect', () => {
      leaveSpace(true).catch((error: unknown) => logger.error({ error }, 'Could not handle a dropped connection'))
    })
  })

  http.on('close', () => {
    for (const timer of leaving) clearTimeout(timer)
  })
  return io
}
