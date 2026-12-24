import { createSpaceSchema, joinSpaceSchema, renameSpaceSchema, spaceCodeSchema } from '@musicspace/contracts'
import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../../core/errors.ts'
import type { RateLimiter } from '../../core/rate-limiter.ts'
import { requireViewer, type FindViewer } from '../auth/viewer.ts'
import type { SpacesService } from './spaces.service.ts'

interface Dependencies {
  spaces: SpacesService
  findViewer: FindViewer
  /** Slows down anyone guessing codes, by network address. */
  wrongCodes: RateLimiter
}

const memberIdSchema = z.uuid()

export function createSpacesRoutes({ spaces, findViewer, wrongCodes }: Dependencies): Router {
  const router = Router()

  const guardCode = async <T>(address: string, work: () => Promise<T>): Promise<T> => {
    try {
      return await work()
    } catch (error) {
      if (error instanceof AppError && error.code === 'not-found') wrongCodes.take(address)
      throw error
    }
  }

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
    response.json(await guardCode(request.ip ?? '', () => spaces.summary(code, viewer)))
  })

  router.post('/:code/join', async (request, response) => {
    const code = spaceCodeSchema.parse(request.params.code)
    const viewer = await requireViewer(findViewer, request)
    const { name } = joinSpaceSchema.parse(request.body)
    await guardCode(request.ip ?? '', () => spaces.join(code, viewer, name))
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
