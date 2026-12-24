import sharp from 'sharp'

export type Colours = readonly [string, string]

interface Bucket {
  weight: number
  red: number
  green: number
  blue: number
}

const hex = (value: number) => Math.round(value).toString(16).padStart(2, '0')
const distance = (a: number[], b: number[]) => Math.hypot(...a.map((value, i) => value - (b[i] ?? 0)))
const MIN_DISTANCE = 90

/** Two clearly different, lively colours from a song's artwork, for its record and the cabinet's lights. */
export async function coloursFromArtwork(image: Uint8Array): Promise<Colours | null> {
  let pixels: Buffer
  try {
    pixels = await sharp(image, { limitInputPixels: 4_000_000 }).resize(48, 27, { fit: 'cover', kernel: 'nearest' }).removeAlpha().toColourspace('srgb').raw().toBuffer()
  } catch {
    return null
  }
  const buckets = new Map<number, Bucket>()
  for (let i = 0; i + 2 < pixels.length; i += 3) {
    const [red = 0, green = 0, blue = 0] = [pixels[i], pixels[i + 1], pixels[i + 2]]
    const [low, high] = [Math.min(red, green, blue), Math.max(red, green, blue)]
    // Greys, blacks and whites count for little. They make dull lights.
    const saturation = high === 0 ? 0 : (high - low) / high
    const weight = 0.05 + saturation * (high / 255)
    const key = ((red >> 5) << 6) | ((green >> 5) << 3) | (blue >> 5)
    const bucket = buckets.get(key) ?? { weight: 0, red: 0, green: 0, blue: 0 }
    bucket.weight += weight
    bucket.red += red * weight
    bucket.green += green * weight
    bucket.blue += blue * weight
    buckets.set(key, bucket)
  }
  const ranked = [...buckets.values()]
    .sort((a, b) => b.weight - a.weight)
    .map((bucket) => [bucket.red / bucket.weight, bucket.green / bucket.weight, bucket.blue / bucket.weight])
  const first = ranked[0]
  if (!first) return null
  const second = ranked.find((colour) => distance(colour, first) > MIN_DISTANCE) ?? first.map((value) => value + (255 - value) * 0.55)
  return [`#${first.map(hex).join('')}`, `#${second.map(hex).join('')}`]
}

const FALLBACKS: readonly Colours[] = [
  ['#d9482b', '#f2c14e'],
  ['#2e6f95', '#f4e3b2'],
  ['#3c6e47', '#e8d7a0'],
  ['#c8553d', '#588b8b'],
  ['#7a3e65', '#f0a868'],
]

/** For artwork that can't be read. The same video always gets the same pair. */
export function fallbackColours(videoId: string): Colours {
  const sum = Array.from(videoId).reduce((total, character) => total + character.charCodeAt(0), 0)
  return FALLBACKS[sum % FALLBACKS.length] ?? ['#d9482b', '#f2c14e']
}
