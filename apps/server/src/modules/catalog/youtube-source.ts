import type { Song } from '@musicspace/contracts'
import type { Logger } from 'pino'
import { z } from 'zod'
import { AppError } from '../../core/errors.ts'
import { parseDuration } from './duration.ts'
import type { SongSource } from './song-source.ts'

const API = 'https://www.googleapis.com/youtube/v3'
const TIMEOUT_MS = 6000
const RESULTS = 10
const MAX_ARTWORK_BYTES = 2_000_000

const thumbnail = z.object({ url: z.url() })
const videosSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      snippet: z.object({
        title: z.string(),
        channelTitle: z.string(),
        liveBroadcastContent: z.string().optional(),
        thumbnails: z.object({ medium: thumbnail.optional(), high: thumbnail.optional(), default: thumbnail.optional() }),
      }),
      contentDetails: z.object({ duration: z.string().optional() }).optional(),
      status: z.object({ embeddable: z.boolean().optional() }).optional(),
    }),
  ),
})
const searchSchema = z.object({ items: z.array(z.object({ id: z.object({ videoId: z.string().optional() }) })) })
const oembedSchema = z.object({ title: z.string(), author_name: z.string() })

/** Artwork without black bars. It exists for every video. */
export const thumbnailFor = (videoId: string): string => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`

async function request(url: string): Promise<Response> {
  try {
    return await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch {
    throw new AppError('youtube-down')
  }
}

async function artwork(url: string): Promise<Uint8Array | null> {
  // Only ever fetch from YouTube's own image servers.
  const { protocol, hostname } = new URL(url)
  if (protocol !== 'https:' || !(hostname === 'i.ytimg.com' || hostname.endsWith('.ytimg.com'))) return null
  const response = await request(url).catch(() => null)
  if (!response?.ok) return null
  const bytes = new Uint8Array(await response.arrayBuffer())
  return bytes.length <= MAX_ARTWORK_BYTES ? bytes : null
}

/** Uses the YouTube Data API. One search costs 1 of 100 a day. Looking up details is nearly free. */
export function createYouTubeSource(apiKey: string, logger: Pick<Logger, 'warn'>): SongSource {
  const call = async <T>(path: string, params: Record<string, string>, schema: z.ZodType<T>): Promise<T> => {
    const response = await request(`${API}/${path}?${new URLSearchParams({ ...params, key: apiKey })}`)
    if (!response.ok) {
      const answer = await response.text()
      if (/quotaExceeded|rateLimitExceeded|dailyLimitExceeded/.test(answer)) throw new AppError('search-limit')
      logger.warn({ status: response.status, answer: answer.slice(0, 500) }, 'YouTube refused a request')
      throw new AppError('youtube-down')
    }
    const answer = schema.safeParse(await response.json().catch(() => null))
    if (answer.success) return answer.data
    logger.warn({ error: answer.error }, 'YouTube sent something unexpected')
    throw new AppError('youtube-down')
  }

  const details = async (videoIds: readonly string[]): Promise<Song[]> => {
    if (videoIds.length === 0) return []
    const { items } = await call('videos', { part: 'snippet,contentDetails,status', id: videoIds.join(','), maxResults: '50' }, videosSchema)
    const songs = new Map(
      items
        .filter((item) => item.status?.embeddable !== false)
        .map(({ id, snippet, contentDetails }): [string, Song] => [
          id,
          {
            videoId: id,
            title: snippet.title,
            channel: snippet.channelTitle,
            thumbnailUrl: snippet.thumbnails.medium?.url ?? snippet.thumbnails.high?.url ?? thumbnailFor(id),
            durationSeconds: parseDuration(contentDetails?.duration),
            isLive: snippet.liveBroadcastContent === 'live' || snippet.liveBroadcastContent === 'upcoming',
          },
        ]),
    )
    return videoIds.flatMap((id) => songs.get(id) ?? [])
  }

  return {
    canSearch: true,
    details,
    artwork,
    async search(query) {
      const { items } = await call(
        'search',
        { part: 'id', type: 'video', videoEmbeddable: 'true', maxResults: String(RESULTS), q: query },
        searchSchema,
      )
      // Search returns titles with HTML codes in them and no length, so read the details properly.
      return details(items.flatMap((item) => item.id.videoId ?? []))
    },
  }
}

/** Works without an API key: pasted links only, and no song lengths. */
export function createKeylessSource(): SongSource {
  return {
    canSearch: false,
    artwork,
    async search() {
      throw new AppError('search-off')
    },
    async details(videoIds) {
      const songs = await Promise.all(
        videoIds.map(async (videoId): Promise<Song | null> => {
          const watchUrl = `https://www.youtube.com/watch?v=${videoId}`
          const response = await request(`https://www.youtube.com/oembed?${new URLSearchParams({ format: 'json', url: watchUrl })}`)
          if (response.status >= 500) throw new AppError('youtube-down')
          if (!response.ok) return null
          const answer = oembedSchema.safeParse(await response.json().catch(() => null))
          if (!answer.success) throw new AppError('youtube-down')
          const { title, author_name: channel } = answer.data
          return { videoId, title, channel, thumbnailUrl: thumbnailFor(videoId), durationSeconds: null, isLive: false }
        }),
      )
      return songs.filter((song) => song !== null)
    },
  }
}
