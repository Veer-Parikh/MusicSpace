import { expect, test } from 'vitest'
import { useTestApp } from '../../test/test-app.ts'
import { createFakeSource } from '../catalog/fake-source.ts'

const fake = createFakeSource()
let answer = () => {}
const source = {
  ...fake,
  details: async (ids: readonly string[]) => {
    await new Promise<void>((resolve) => (answer = resolve))
    return fake.details(ids)
  },
}
const server = useTestApp({}, { source })

test('someone removed while YouTube is being asked does not get their song in', async () => {
  const host = await server.host()
  const code = await host.createSpace()
  const guest = await server.guest(code, 'Asha')
  const { viewerId } = (await guest.open(code)).snapshot
  const adding = guest.add(code, 'fakesong001')
  await new Promise((resolve) => setTimeout(resolve, 100))
  await host.send('DELETE', `/api/spaces/${code}/members/${viewerId}`)
  answer()
  expect((await adding).error?.code).toBe('removed-from-space')
  expect((await host.open(code)).waiting).toEqual([])
})
