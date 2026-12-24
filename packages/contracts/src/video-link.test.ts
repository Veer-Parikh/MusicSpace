import { expect, test } from 'vitest'
import { videoIdFromLink } from './video-link.ts'

test.each([
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  'https://youtu.be/dQw4w9WgXcQ?si=abc&t=42',
  'youtube.com/watch?list=PL123&v=dQw4w9WgXcQ',
  'https://music.youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
  'https://m.youtube.com/shorts/dQw4w9WgXcQ',
  '  https://www.youtube.com/embed/dQw4w9WgXcQ  ',
])('finds the video in %s', (link) => {
  expect(videoIdFromLink(link)).toBe('dQw4w9WgXcQ')
})

test.each(['never gonna give you up', 'https://example.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ', 'https://youtu.be/short', 'https://www.youtube.com/@channel'])(
  'finds nothing in %s',
  (text) => {
    expect(videoIdFromLink(text)).toBeNull()
  },
)
