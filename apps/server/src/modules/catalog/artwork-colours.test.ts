import sharp from 'sharp'
import { expect, test } from 'vitest'
import { coloursFromArtwork, fallbackColours } from './artwork-colours.ts'

const picture = (left: string, right: string) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="${left}"/><rect x="190" width="130" height="180" fill="${right}"/></svg>`))
    .png()
    .toBuffer()

test('finds the two main colours', async () => {
  expect(await coloursFromArtwork(await picture('#cc2200', '#0066cc'))).toEqual(['#cc2200', '#0066cc'])
})

test('a single colour gets a lighter partner', async () => {
  const [first, second] = (await coloursFromArtwork(await picture('#224466', '#224466')))!
  expect(first).toBe('#224466')
  expect(second).not.toBe(first)
})

test('something that is not a picture gives nothing, and the fallback is steady', async () => {
  expect(await coloursFromArtwork(new Uint8Array([1, 2, 3]))).toBeNull()
  expect(fallbackColours('dQw4w9WgXcQ')).toEqual(fallbackColours('dQw4w9WgXcQ'))
})
