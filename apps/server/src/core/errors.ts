import type { ErrorCode } from '@musicspace/contracts'

const DEFAULTS: Record<ErrorCode, { status: number; message: string }> = {
  'bad-request': { status: 400, message: 'Something in that request was not right.' },
  'not-signed-in': { status: 401, message: 'Sign in first.' },
  'not-allowed': { status: 403, message: 'Only the host can do that.' },
  'not-found': { status: 404, message: 'We could not find that.' },
  'not-a-member': { status: 403, message: 'Join this space first.' },
  'removed-from-space': { status: 403, message: 'The host has removed you from this space.' },
  'space-full': { status: 409, message: 'This space is full. Try again when someone has left.' },
  'queue-full': { status: 409, message: 'The queue is full. Try again after a few songs.' },
  'too-many-songs': { status: 409, message: 'You have 5 songs waiting. Add more once one has played.' },
  'song-too-long': { status: 422, message: 'Guests can add songs up to 15 minutes long.' },
  'song-is-live': { status: 422, message: 'Live streams cannot be queued.' },
  'song-unavailable': { status: 422, message: 'That video cannot be played here. Try another version.' },
  'song-not-waiting': { status: 409, message: 'That song is no longer waiting.' },
  'too-many-spaces': { status: 409, message: 'You have 50 spaces. Delete one to make room.' },
  'song-changed': { status: 409, message: 'The song had already changed.' },
  'search-off': { status: 503, message: 'Search is not set up here. Paste a YouTube link instead.' },
  'search-limit': { status: 429, message: 'No searches left for today. Pasting a YouTube link still works.' },
  'too-many-requests': { status: 429, message: 'That was a lot at once. Wait a moment and try again.' },
  'youtube-down': { status: 502, message: 'YouTube did not answer. Try again in a moment.' },
  'server-error': { status: 500, message: 'Something went wrong on our side. Try again.' },
}

/** A failure we expect and can explain. Anything else is a bug and reaches people as `server-error`. */
export class AppError extends Error {
  readonly code: ErrorCode
  readonly status: number

  constructor(code: ErrorCode, message = DEFAULTS[code].message) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.status = DEFAULTS[code].status
  }
}

/** Nobody has a space with this code. Told apart so that guessing can be counted. */
export class UnknownCodeError extends AppError {
  constructor() {
    super('not-found', 'No space has that code. Check it and try again.')
  }
}
