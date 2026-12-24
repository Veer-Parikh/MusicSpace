import { expect, test } from 'vitest'
import { useTestApp } from '../../test/test-app.ts'

const server = useTestApp()
const DAY_MS = 24 * 60 * 60 * 1000

test('song details are refreshed before 30 days, or deleted when YouTube no longer has them', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const { body: kept } = await host.add(code, 'fakesong001')
  const { body: gone } = await host.add(code, 'fakesong002')
  const { db } = server.app
  const old = new Date(Date.now() - 29.5 * DAY_MS)
  await db.entry.update({ where: { id: kept.entryId }, data: { title: 'Old title', detailsFetchedAt: old } })
  await db.entry.update({ where: { id: gone.entryId }, data: { videoId: 'deletedvid0', detailsFetchedAt: old } })

  await server.app.housekeeping()

  const left = await db.entry.findMany({ where: { space: { code } } })
  expect(left.map((entry) => entry.title)).toEqual(['Night Bus Home'])
  expect(left[0]!.detailsFetchedAt.getTime()).toBeGreaterThan(Date.now() - DAY_MS)
})

test('guests who have not been back for 30 days are forgotten, hosts are not', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  await server.guest(code, 'Asha')
  await server.app.housekeeping()
  expect(await server.app.db.user.count({ where: { isAnonymous: true } })).toBe(1)

  await server.app.housekeeping(new Date(Date.now() + 31 * DAY_MS))
  expect(await server.app.db.user.count({ where: { isAnonymous: true } })).toBe(0)
  expect((await server.person().send('GET', `/api/spaces/${code}`)).status).toBe(200)
})
