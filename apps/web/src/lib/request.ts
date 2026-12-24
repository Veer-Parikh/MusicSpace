import type { ErrorCode } from '@musicspace/contracts'
import { SERVER_URL } from './env.ts'

/** A request that didn't work, with a message for the person using the app. */
export class RequestError extends Error {
  readonly code: ErrorCode | 'offline' | (string & {})

  constructor(code: RequestError['code'], message: string) {
    super(message)
    this.name = 'RequestError'
    this.code = code
  }
}

interface FailedBody {
  /** From our own routes. */
  error?: { code: string; message: string }
  /** From the login library. */
  code?: string
  message?: string
}

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(SERVER_URL + path, {
      method,
      credentials: 'include',
      ...(body !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    })
  } catch {
    throw new RequestError('offline', 'We could not reach MusicSpace. Check your connection and try again.')
  }
  const text = await response.text()
  const isJson = response.headers.get('content-type')?.includes('json')
  const parsed: unknown = isJson && text ? JSON.parse(text) : undefined
  if (response.ok) return parsed as T
  const failed = (parsed ?? {}) as FailedBody
  throw new RequestError(
    failed.error?.code ?? failed.code ?? 'server-error',
    failed.error?.message ?? failed.message ?? 'Something went wrong. Try again.',
  )
}

export const messageOf = (error: unknown): string => (error instanceof RequestError ? error.message : 'Something went wrong. Try again.')
