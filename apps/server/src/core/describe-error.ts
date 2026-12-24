import type { ApiErrorBody } from '@musicspace/contracts'
import { ZodError } from 'zod'
import { AppError } from './errors.ts'

/** Turns any failure into the one shape people and programs see. Unexpected ones give nothing away. */
export function describeError(error: unknown, requestId: string): { status: number; body: ApiErrorBody } {
  const { status, code, message } = toAppError(error)
  return { status, body: { error: { code, message, requestId } } }
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error
  if (error instanceof ZodError) return new AppError('bad-request', error.issues[0]?.message)
  return new AppError(isBodyParserError(error) ? 'bad-request' : 'server-error')
}

/** Express throws these for broken or oversized JSON. */
const isBodyParserError = (error: unknown): boolean =>
  error instanceof Error && 'status' in error && typeof error.status === 'number' && error.status >= 400 && error.status < 500
