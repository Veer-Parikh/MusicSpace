import { spaceCodeSchema } from '@musicspace/contracts'
import type { ErrorRequestHandler, RequestHandler } from 'express'
import { AppError, UnknownCodeError } from '../../core/errors.ts'
import type { RateLimiter } from '../../core/rate-limiter.ts'
import type { FindViewer } from '../auth/viewer.ts'
import type { SpacesService } from './spaces.service.ts'

interface Dependencies {
  spaces: SpacesService
  findViewer: FindViewer
  /** Wrong codes, by network address. */
  wrongCodes: RateLimiter
}

/**
 * Stops anyone guessing codes. An address with too many wrong ones gets no answer
 * about any code, right or wrong. People already in the space carry on, because a
 * whole party can share one address.
 */
export function guardCodes({ spaces, findViewer, wrongCodes }: Dependencies): { before: RequestHandler; after: ErrorRequestHandler } {
  return {
    before: async (request, _response, next) => {
      if (wrongCodes.isEmpty(request.ip ?? '')) {
        const viewer = await findViewer(request.headers)
        const code = spaceCodeSchema.parse(request.params.code)
        if (!viewer || !(await spaces.isInside(code, viewer))) throw new AppError('too-many-requests')
      }
      next()
    },
    after: (error, request, _response, next) => {
      if (error instanceof UnknownCodeError) wrongCodes.take(request.ip ?? '')
      next(error)
    },
  }
}
