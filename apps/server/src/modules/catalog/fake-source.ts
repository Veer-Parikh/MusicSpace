import type { Song } from '@musicspace/contracts'
import type { SongSource } from './song-source.ts'

const song = (index: number, title: string, channel: string, durationSeconds: number, isLive = false): Song => {
  const videoId = `fakesong${String(index).padStart(3, '0')}`
  const hue = (index * 67) % 360
  const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="hsl(${hue} 55% 40%)"/><circle cx="200" cy="100" r="70" fill="hsl(${(hue + 40) % 360} 75% 65%)"/></svg>`
  return { videoId, title, channel, thumbnailUrl: `data:image/svg+xml,${encodeURIComponent(art)}`, durationSeconds, isLive }
}

/** Made-up songs for tests and for trying the app without YouTube. */
export const FAKE_SONGS: readonly Song[] = [
  song(1, 'Night Bus Home', 'The Test Pressings', 12),
  song(2, 'Second Side', 'The Test Pressings', 12),
  song(3, 'Bakelite Morning', 'Mono Club', 12),
  song(4, 'Needle Drop', 'Mono Club', 180),
  song(5, 'बारिश &amp; चाय', 'Test Artists', 200),
  song(6, 'A Very Long Set', 'Slow Hands', 16 * 60),
  song(7, 'Live From Nowhere', 'Broadcast Desk', 0, true),
  song(8, 'Static Bloom', 'Radio Test', 190),
  song(9, 'Corner Booth', 'Radio Test', 210),
  song(10, 'Loose Change', 'Diner Tapes', 175),
  song(11, 'Quarter Past', 'Diner Tapes', 185),
  song(12, 'Chrome Moon', 'Diner Tapes', 195),
  song(13, 'The Longest Title (Official Video) | Remastered in Stereo from the Original Tapes, with Lyrics, 2026', 'Diner Tapes', 205),
]

export function createFakeSource(): SongSource {
  return {
    canSearch: true,
    async details(videoIds) {
      return videoIds.flatMap((id) => FAKE_SONGS.find((s) => s.videoId === id) ?? [])
    },
    async search(query) {
      const words = query.toLowerCase()
      return FAKE_SONGS.filter((s) => `${s.title} ${s.channel}`.toLowerCase().includes(words))
    },
    async artwork(url) {
      return new TextEncoder().encode(decodeURIComponent(url.slice(url.indexOf(',') + 1)))
    },
  }
}
