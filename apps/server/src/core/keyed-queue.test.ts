import { expect, test } from 'vitest'
import { KeyedQueue } from './keyed-queue.ts'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

test('jobs with one key run in order, even when the first is slowest or fails', async () => {
  const queue = new KeyedQueue()
  const order: string[] = []
  const first = queue.run('a', async () => {
    await wait(20)
    order.push('first')
    throw new Error('failed')
  })
  const second = queue.run('a', async () => void order.push('second'))
  const other = queue.run('b', async () => void order.push('other'))
  await expect(first).rejects.toThrow('failed')
  await Promise.all([second, other])
  expect(order).toEqual(['other', 'first', 'second'])
})
