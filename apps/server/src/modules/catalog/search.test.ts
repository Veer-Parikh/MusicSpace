import type { SearchResponse } from '@musicspace/contracts'
import { beforeEach, expect, test, vi } from 'vitest'
import { AppError } from '../../core/errors.ts'
import { useTestApp } from '../../test/test-app.ts'
import { createFakeSource } from './fake-source.ts'

const source = createFakeSource()
const asked = vi.spyOn(source, 'search')
const server = useTestApp({ SEARCHES_PER_PERSON: '2', SEARCHES_PER_SPACE: '3' }, { source })

beforeEach(async () => {
  asked.mockClear()
  await server.app.db.searchCache.deleteMany()
})

const search = (person: Awaited<ReturnType<typeof server.host>>, code: string, text: string) =>
  person.send<SearchResponse>('GET', `/api/spaces/${code}/search?${new URLSearchParams({ q: text })}`)

test('the same search asks YouTube once, whoever makes it', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  expect((await search(host, code, 'Radio  Test')).body.songs.map((s) => s.title)).toEqual(['Static Bloom', 'Corner Booth'])
  expect((await search(guest, code, 'radio test')).body.songs).toHaveLength(2)
  expect(asked).toHaveBeenCalledTimes(1)
})

test('searches run out per person, then per space, but links and repeats still work', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  await search(host, code, 'mono')
  await search(host, code, 'diner')
  expect((await search(host, code, 'slow')).error?.code).toBe('search-limit')
  expect((await search(host, code, 'mono')).status).toBe(200)

  await search(guest, code, 'slow')
  expect((await search(guest, code, 'test')).error?.code).toBe('search-limit')

  const linked = await search(guest, code, 'https://youtu.be/fakesong004?si=abc')
  expect(linked.body.songs.map((s) => s.title)).toEqual(['Needle Drop'])
})

test('links to other sites are explained, and strangers cannot search', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  expect((await search(host, code, 'https://example.com/song')).error?.message).toBe('Only YouTube links work here.')
  const stranger = server.person()
  await stranger.becomeGuest()
  expect((await search(stranger, code, 'mono')).error?.code).toBe('not-a-member')
})

test('searches sent at the same moment cannot pass the limit, and one that YouTube failed is not counted', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  asked.mockRejectedValueOnce(new AppError('youtube-down'))
  expect((await search(host, code, 'first')).error?.code).toBe('youtube-down')
  const answers = await Promise.all(['a', 'b', 'c', 'd', 'e'].map((text) => search(host, code, text)))
  expect(answers.map((answer) => answer.status).sort()).toEqual([200, 200, 429, 429, 429])
})
