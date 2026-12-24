import { searchSchema, spaceCodeSchema, type SearchResponse } from '@musicspace/contracts'
import { Router } from 'express'
import type { RateLimiter } from '../../core/rate-limiter.ts'
import { requireViewer, type FindViewer } from '../auth/viewer.ts'
import type { SpacesService } from '../spaces/spaces.service.ts'
import type { CatalogService } from './catalog.service.ts'

interface Dependencies {
  catalog: CatalogService
  spaces: SpacesService
  findViewer: FindViewer
  searching: RateLimiter
}

export function createCatalogRoutes({ catalog, spaces, findViewer, searching }: Dependencies): Router {
  const router = Router()
  router.get('/:code/search', async (request, response) => {
    const viewer = await requireViewer(findViewer, request)
    const { q } = searchSchema.parse(request.query)
    const { space } = await spaces.access(spaceCodeSchema.parse(request.params.code), viewer)
    searching.take(viewer.userId)
    response.json({ songs: await catalog.search(space.id, viewer.userId, q) } satisfies SearchResponse)
  })
  return router
}
