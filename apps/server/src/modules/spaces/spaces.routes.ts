import { createSpaceSchema, joinSpaceSchema, renameSpaceSchema, spaceCodeSchema } from '@musicspace/contracts'
import { Router } from 'express'
import { z } from 'zod'
import type { RateLimiter } from '../../core/rate-limiter.ts'
import { requireViewer, type FindViewer } from '../auth/viewer.ts'
import type { SpacesService } from './spaces.service.ts'

interface Dependencies {
  spaces: SpacesService
  findViewer: FindViewer
  joining: RateLimiter
}

const memberIdSchema = z.uuid()

export function createSpacesRoutes({ spaces, findViewer, joining }: Dependencies): Router {
  const router = Router()

  router.post('/', async (request, response) => {
    const viewer = await requireViewer(findViewer, request)
    response.status(201).json(await spaces.create(viewer, createSpaceSchema.parse(request.body).name))
  })

  router.get('/', async (request, response) => {
    response.json({ spaces: await spaces.listOwn(await requireViewer(findViewer, request)) })
  })

  router.get('/:code', async (request, response) => {
    const code = spaceCodeSchema.parse(request.params.code)
    const viewer = await findViewer(request.headers)
    response.json(await spaces.summary(code, viewer))
  })

  router.post('/:code/join', async (request, response) => {
    const code = spaceCodeSchema.parse(request.params.code)
    const viewer = await requireViewer(findViewer, request)
    const { name } = joinSpaceSchema.parse(request.body)
    joining.take(viewer.userId)
    await spaces.join(code, viewer, name)
    response.status(204).end()
  })

  router.post('/:code/leave', async (request, response) => {
    await spaces.leave(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request))
    response.status(204).end()
  })

  router.patch('/:code', async (request, response) => {
    const { name } = renameSpaceSchema.parse(request.body)
    await spaces.rename(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request), name)
    response.status(204).end()
  })

  router.delete('/:code', async (request, response) => {
    await spaces.delete(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request))
    response.status(204).end()
  })

  router.delete('/:code/members/:memberId', async (request, response) => {
    const memberId = memberIdSchema.parse(request.params.memberId)
    await spaces.removeMember(spaceCodeSchema.parse(request.params.code), await requireViewer(findViewer, request), memberId)
    response.status(204).end()
  })

  return router
}
