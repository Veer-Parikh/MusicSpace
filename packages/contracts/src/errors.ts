export const ERROR_CODES = [
  'bad-request',
  'not-signed-in',
  'not-allowed',
  'not-found',
  'not-a-member',
  'removed-from-space',
  'space-full',
  'queue-full',
  'too-many-songs',
  'song-too-long',
  'song-is-live',
  'song-unavailable',
  'song-not-waiting',
  'too-many-spaces',
  'song-changed',
  'search-off',
  'search-limit',
  'too-many-requests',
  'youtube-down',
  'server-error',
] as const

export type ErrorCode = (typeof ERROR_CODES)[number]

/** Every failed request and live event answers with this. */
export interface ApiError {
  code: ErrorCode
  /** Written for the person using the app. */
  message: string
  requestId: string
}

export interface ApiErrorBody {
  error: ApiError
}
