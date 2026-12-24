import { fromNodeHeaders } from 'better-auth/node'
import type { Request } from 'express'
import type { IncomingHttpHeaders } from 'node:http'
import { AppError } from '../../core/errors.ts'
import type { Auth } from './auth.ts'

/** The person making a request. */
export interface Viewer {
  userId: string
  name: string
  /** Guests have only given a name. Hosts have an account. */
  isGuest: boolean
}

export type FindViewer = (headers: IncomingHttpHeaders) => Promise<Viewer | null>

export const createFindViewer =
  (auth: Auth): FindViewer =>
  async (headers) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(headers) })
    return session && { userId: session.user.id, name: session.user.name, isGuest: Boolean(session.user.isAnonymous) }
  }

export async function requireViewer(findViewer: FindViewer, request: Request): Promise<Viewer> {
  const viewer = await findViewer(request.headers)
  if (!viewer) throw new AppError('not-signed-in')
  return viewer
}
