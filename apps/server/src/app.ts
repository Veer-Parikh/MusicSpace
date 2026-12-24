import { randomUUID } from 'node:crypto'
import { createServer, type Server as HttpServer } from 'node:http'
import { toNodeHandler } from 'better-auth/node'
import cors from 'cors'
import express, { type ErrorRequestHandler, type RequestHandler } from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import { pinoHttp } from 'pino-http'
import type { Config } from './core/config.ts'
import { createDatabase, type Database } from './core/db.ts'
import { describeError } from './core/describe-error.ts'
import { AppError } from './core/errors.ts'
import { createLogger } from './core/logger.ts'
import { LiveChannel } from './core/live-channel.ts'
import { RateLimiter } from './core/rate-limiter.ts'
import { CLIENT_ADDRESS_HEADER, createAuth } from './modules/auth/auth.ts'
import { moveGuestToAccount } from './modules/auth/move-guest.ts'
import { createMailer, type Mailer } from './modules/auth/mailer.ts'
import { createFindViewer } from './modules/auth/viewer.ts'
import { CatalogRepository } from './modules/catalog/catalog.repository.ts'
import { createCatalogRoutes } from './modules/catalog/catalog.routes.ts'
import { CatalogService } from './modules/catalog/catalog.service.ts'
import { createFakeSource } from './modules/catalog/fake-source.ts'
import type { SongSource } from './modules/catalog/song-source.ts'
import { createKeylessSource, createYouTubeSource } from './modules/catalog/youtube-source.ts'
import { runHousekeeping } from './modules/housekeeping/housekeeping.ts'
import { PlaybackRepository } from './modules/playback/playback.repository.ts'
import { createPlaybackRoutes } from './modules/playback/playback.routes.ts'
import { PlaybackService } from './modules/playback/playback.service.ts'
import { QueueRepository } from './modules/queue/queue.repository.ts'
import { createQueueRoutes } from './modules/queue/queue.routes.ts'
import { QueueService } from './modules/queue/queue.service.ts'
import { createGateway } from './modules/realtime/gateway.ts'
import { Presence } from './modules/realtime/presence.ts'
import { guardCodes } from './modules/spaces/guard-codes.ts'
import { SpaceChanges } from './modules/spaces/space-changes.ts'
import { SpacesRepository } from './modules/spaces/spaces.repository.ts'
import { createSpacesRoutes } from './modules/spaces/spaces.routes.ts'
import { SpacesService } from './modules/spaces/spaces.service.ts'

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS

export interface Overrides {
  logger?: Logger
  source?: SongSource
  mailer?: Mailer
  now?: () => number
}

export interface App {
  http: HttpServer
  db: Database
  playback: PlaybackService
  housekeeping(now?: Date): Promise<void>
  /** Starts the clocks that run in the background. Tests drive them by hand instead. */
  startTimers(): void
  close(): Promise<void>
}

function chooseSource(config: Config, logger: Logger): SongSource {
  if (config.YOUTUBE_MODE === 'fake') {
    logger.warn('Using made-up songs. Set YOUTUBE_MODE=live for real ones')
    return createFakeSource()
  }
  if (config.YOUTUBE_API_KEY) return createYouTubeSource(config.YOUTUBE_API_KEY, logger)
  logger.warn('YOUTUBE_API_KEY is not set. Search is off, and pasted links still work')
  return createKeylessSource()
}

/** Puts the server together. Every part gets what it needs handed to it here, and nowhere else. */
export async function createApp(config: Config, overrides: Overrides = {}): Promise<App> {
  const logger = overrides.logger ?? createLogger(config.LOG_LEVEL)
  const now = overrides.now ?? Date.now
  const source = overrides.source ?? chooseSource(config, logger)
  const db = createDatabase(config.DATABASE_URL)
  const live = new LiveChannel()
  const presence = new Presence()
  const changes = new SpaceChanges(db, now)
  const repository = new SpacesRepository(db)
  const spaces = new SpacesService(repository, changes, presence, live)
  const auth = createAuth({
    config,
    db,
    mailer: overrides.mailer ?? createMailer(config, logger),
    logger,
    beforeAccountDeleted: (userId) => spaces.deleteAllOf(userId),
    linkGuest: (guestId, accountId) => moveGuestToAccount({ db, changes, repository, presence }, guestId, accountId),
  })
  const findViewer = createFindViewer(auth)

  const catalog = new CatalogService(source, new CatalogRepository(db), {
    perSpace: config.SEARCHES_PER_SPACE,
    perPerson: config.SEARCHES_PER_PERSON,
  })
  const queue = new QueueService(new QueueRepository(), spaces, changes, catalog)
  const playback = new PlaybackService({ repository: new PlaybackRepository(db), spaces, queue, changes, live, logger, now })
  await playback.start()

  const limiters = {
    wrongCodes: new RateLimiter(30, 10 * MINUTE_MS),
    joining: new RateLimiter(20, MINUTE_MS),
    adding: new RateLimiter(20, MINUTE_MS),
    voting: new RateLimiter(90, MINUTE_MS),
    searching: new RateLimiter(20, MINUTE_MS),
  }

  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', config.TRUST_PROXY)
  app.use(helmet())
  app.use(
    pinoHttp({
      logger,
      genReqId: (_request, response) => {
        const id = randomUUID()
        response.setHeader('x-request-id', id)
        return id
      },
      autoLogging: { ignore: (request) => request.url === '/health' },
      serializers: {
        req: (request: { id: string; method: string; url: string }) => ({ id: request.id, method: request.method, url: request.url.split('?')[0] }),
        res: (response: { statusCode: number }) => ({ statusCode: response.statusCode }),
      },
    }),
  )
  app.get('/health', async (_request, response) => {
    await db.$queryRaw`SELECT 1`
    response.json({ ok: true })
  })
  app.use(cors({ origin: config.webOrigin, credentials: true }))
  app.use(onlyFromWebApp(config.webOrigin))
  app.use((request, _response, next) => {
    request.headers[CLIENT_ADDRESS_HEADER] = request.ip ?? ''
    next()
  })
  // The login library reads the request itself, so it has to come before the JSON reader.
  app.all('/api/auth/*splat', toNodeHandler(auth))
  app.use(express.json({ limit: '10kb' }))
  const codes = guardCodes({ spaces, findViewer, wrongCodes: limiters.wrongCodes })
  app.use('/api/spaces/:code', codes.before)
  app.use(
    '/api/spaces',
    createSpacesRoutes({ spaces, findViewer, joining: limiters.joining }),
    createQueueRoutes({ queue, findViewer, adding: limiters.adding, voting: limiters.voting }),
    createCatalogRoutes({ catalog, spaces, findViewer, searching: limiters.searching }),
    createPlaybackRoutes({ playback, findViewer }),
    codes.after,
  )
  app.use(() => {
    throw new AppError('not-found')
  })
  const onError: ErrorRequestHandler = (error, request, response, _next) => {
    const { status, body } = describeError(error, String(request.id))
    if (status >= 500) request.log.error({ err: error }, 'Request failed')
    response.status(status).json(body)
  }
  app.use(onError)

  const http = createServer(app)
  const io = createGateway(http, { webOrigin: config.webOrigin, findViewer, spaces, playback, presence, live, logger })
  const timers: NodeJS.Timeout[] = []
  const housekeeping = (at?: Date) => runHousekeeping(db, source, logger, at)

  return {
    http,
    db,
    playback,
    housekeeping,
    startTimers() {
      const tidy = () => housekeeping().catch((error: unknown) => logger.error({ error }, 'Daily tidy-up failed'))
      timers.push(
        setInterval(() => void playback.tick(), 1000),
        setInterval(() => Object.values(limiters).forEach((limiter) => limiter.sweep()), 10 * MINUTE_MS),
        setInterval(() => void tidy(), DAY_MS),
      )
      void tidy()
    },
    async close() {
      timers.forEach(clearInterval)
      await io.close()
      await db.$disconnect()
    },
  }
}

/** Refuses changes sent from other websites with someone's cookies. */
const onlyFromWebApp =
  (webOrigin: string): RequestHandler =>
  (request, _response, next) => {
    const isSafe = request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS'
    if (!isSafe && request.headers.origin !== webOrigin) throw new AppError('not-allowed', 'That request came from somewhere else.')
    next()
  }
