import { addSongSchema, entryIdSchema, spaceCodeSchema } from '@musicspace/contracts'
import { Router } from 'express'
import type { RateLimiter } from '../../core/rate-limiter.ts'
import { requireViewer, type FindViewer } from '../auth/viewer.ts'
import type { QueueService } from './queue.service.ts'

interface Dependencies {
  queue: QueueService
  findViewer: FindViewer
  adding: RateLimiter
  voting: RateLimiter
}

export function createQueueRoutes({ queue, findViewer, adding, voting }: Dependencies): Router {
  const router = Router({ mergeParams: true })

  router.post('/:code/entries', async (request, response) => {
    const viewer = await requireViewer(findViewer, request)
    const { videoId } = addSongSchema.parse(request.body)
    adding.take(viewer.userId)
    const result = await queue.add(spaceCodeSchema.parse(request.params.code), viewer, videoId)
    response.status(result.outcome === 'added' ? 201 : 200).json(result)
  })

  router.delete('/:code/entries/:entryId', async (request, response) => {
    const viewer = await requireViewer(findViewer, request)
    await queue.remove(spaceCodeSchema.parse(request.params.code), viewer, entryIdSchema.parse(request.params.entryId))
    response.status(204).end()
  })

  // Voting says what the person wants rather than "switch", so a repeated tap or retry can't undo it.
  for (const [method, wanted] of [
    ['put', true],
    ['delete', false],
  ] as const) {
    router[method]('/:code/entries/:entryId/vote', async (request, response) => {
      const viewer = await requireViewer(findViewer, request)
      voting.take(viewer.userId)
      await queue.setVote(spaceCodeSchema.parse(request.params.code), viewer, entryIdSchema.parse(request.params.entryId), wanted)
      response.status(204).end()
    })
  }

  router.post('/:code/keep', async (request, response) => {
    await queue.keep(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request))
    response.status(204).end()
  })

  router.post('/:code/clear', async (request, response) => {
    await queue.clear(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request))
    response.status(204).end()
  })

  return router
}
