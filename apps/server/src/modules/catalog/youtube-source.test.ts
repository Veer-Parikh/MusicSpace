import { afterEach, expect, test, vi } from 'vitest'
import { createYouTubeSource } from './youtube-source.ts'

const warn = vi.fn()
const source = createYouTubeSource('the-key', { warn })
const answer = (status: number, body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))
afterEach(() => {
  vi.unstubAllGlobals()
  warn.mockClear()
})

const video = (id: string, title: string, more = {}) => ({
  id,
  snippet: { title, channelTitle: 'Channel', thumbnails: { medium: { url: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` } } },
  contentDetails: { duration: 'PT3M20S' },
  status: { embeddable: true },
  ...more,
})

test('keeps the order asked for, and leaves out videos that cannot be played here', async () => {
  answer(200, { items: [video('b', 'Second'), video('c', 'Blocked', { status: { embeddable: false } }), video('a', 'तेरे बिना')] })
  const songs = await source.details(['a', 'b', 'c'])
  expect(songs.map(({ title, durationSeconds }) => [title, durationSeconds])).toEqual([['तेरे बिना', 200], ['Second', 200]])
})

test('running out of searches is told apart from other refusals, whose reason is logged', async () => {
  answer(403, { error: { message: 'Quota used up', errors: [{ reason: 'quotaExceeded' }] } })
  await expect(source.search('x')).rejects.toMatchObject({ code: 'search-limit' })
  answer(403, { error: { message: 'YouTube Data API v3 has not been used in this project', errors: [{ reason: 'accessNotConfigured' }] } })
  await expect(source.search('x')).rejects.toMatchObject({ code: 'youtube-down' })
  expect(JSON.stringify(warn.mock.calls)).toContain('has not been used in this project')
  expect(JSON.stringify(warn.mock.calls)).not.toContain('the-key')
})

test('an answer that makes no sense counts as YouTube being down', async () => {
  answer(200, { surprise: true })
  await expect(source.details(['a'])).rejects.toMatchObject({ code: 'youtube-down' })
  expect(warn).toHaveBeenCalled()
})
