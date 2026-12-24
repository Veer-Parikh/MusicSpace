import { playNowSchema, skipSchema, spaceCodeSchema } from '@musicspace/contracts'
import { Router } from 'express'
import { requireViewer, type FindViewer } from '../auth/viewer.ts'
import type { PlaybackService } from './playback.service.ts'

export function createPlaybackRoutes({ playback, findViewer }: { playback: PlaybackService; findViewer: FindViewer }): Router {
  const router = Router()

  router.post('/:code/playback/skip', async (request, response) => {
    const { endingEntryId } = skipSchema.parse(request.body)
    await playback.skip(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request), endingEntryId)
    response.status(204).end()
  })

  router.post('/:code/playback/play-now', async (request, response) => {
    const { entryId, endingEntryId } = playNowSchema.parse(request.body)
    await playback.playNow(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request), entryId, endingEntryId)
    response.status(204).end()
  })

  router.post('/:code/playback/pause', async (request, response) => {
    await playback.pause(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request))
    response.status(204).end()
  })

  router.post('/:code/playback/resume', async (request, response) => {
    await playback.resume(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request))
    response.status(204).end()
  })

  router.post('/:code/playback/without-room', async (request, response) => {
    await playback.carryOnWithoutRoom(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request))
    response.status(204).end()
  })

  return router
}
