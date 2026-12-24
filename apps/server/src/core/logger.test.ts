import { Writable } from 'node:stream'
import { expect, test } from 'vitest'
import { AppError } from './errors.ts'
import { createLogger } from './logger.ts'

test('the log says what went wrong, and never shows a login', () => {
  const lines: string[] = []
  const logger = createLogger('info', new Writable({ write: (chunk, _encoding, done) => (lines.push(String(chunk)), done()) }))
  logger.error({ error: new Error('The disk is full') }, 'Could not save')
  logger.error({ error: new AppError('youtube-down') }, 'No songs')
  logger.info({ req: { headers: { cookie: 'session=secret' } } }, 'A request')
  expect(lines[0]).toContain('The disk is full')
  expect(lines[1]).toContain('YouTube did not answer')
  expect(lines.join()).not.toContain('secret')
})
