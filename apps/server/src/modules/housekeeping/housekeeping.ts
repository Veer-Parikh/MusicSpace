import type { Logger } from 'pino'
import type { Database } from '../../core/db.ts'
import type { SongSource } from '../catalog/song-source.ts'

const DAY_MS = 24 * 60 * 60 * 1000
/** YouTube allows its details to be stored for 30 days. Refreshing early leaves room for a failed night. */
const REFRESH_AFTER_DAYS = 25
const DELETE_AFTER_DAYS = 29
const GUEST_DAYS = 30
const BATCH = 50

/** The daily tidy-up: old song details, old searches, and guests who haven't been back. */
export async function runHousekeeping(db: Database, source: SongSource, logger: Logger, now = new Date()): Promise<void> {
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS)

  await db.searchCache.deleteMany({ where: { fetchedAt: { lt: daysAgo(1) } } })
  await db.searchUse.deleteMany({ where: { searchedAt: { lt: daysAgo(2) } } })
  await db.session.deleteMany({ where: { expiresAt: { lt: now } } })
  await db.verification.deleteMany({ where: { expiresAt: { lt: now } } })
  await db.rateLimit.deleteMany({ where: { lastRequest: { lt: BigInt(daysAgo(1).getTime()) } } })

  const guests = await db.user.deleteMany({
    where: { isAnonymous: true, createdAt: { lt: daysAgo(GUEST_DAYS) }, members: { none: { lastSeenAt: { gte: daysAgo(GUEST_DAYS) } } } },
  })

  const stale = await db.entry.findMany({
    where: { detailsFetchedAt: { lt: daysAgo(REFRESH_AFTER_DAYS) } },
    select: { videoId: true },
    distinct: ['videoId'],
  })
  for (let i = 0; i < stale.length; i += BATCH) {
    const ids = stale.slice(i, i + BATCH).map((entry) => entry.videoId)
    try {
      for (const { videoId, title, channel, thumbnailUrl, durationSeconds } of await source.details(ids)) {
        await db.entry.updateMany({ where: { videoId }, data: { title, channel, thumbnailUrl, durationSeconds, detailsFetchedAt: now } })
      }
    } catch (error) {
      logger.warn({ error }, 'Could not refresh song details. Trying again tomorrow')
      break
    }
  }
  const expired = await db.entry.deleteMany({ where: { detailsFetchedAt: { lt: daysAgo(DELETE_AFTER_DAYS) } } })
  logger.info({ guests: guests.count, refreshed: stale.length, expired: expired.count }, 'Daily tidy-up done')
}
