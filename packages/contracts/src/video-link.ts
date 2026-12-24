const VIDEO_ID = /^[\w-]{11}$/
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'])

/** The video id in a pasted YouTube link, or null if it isn't one. Extra parameters don't matter. */
export function videoIdFromLink(text: string): string | null {
  const trimmed = text.trim()
  if (!/^(https?:\/\/)?([\w-]+\.)?(youtube(-nocookie)?\.com|youtu\.be)\//i.test(trimmed)) return null
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
  } catch {
    return null
  }
  const [first = '', second = ''] = url.pathname.split('/').filter(Boolean)
  let id: string | null = null
  if (url.hostname === 'youtu.be') id = first
  else if (HOSTS.has(url.hostname)) id = ['embed', 'shorts', 'live', 'v'].includes(first) ? second : url.searchParams.get('v')
  return id && VIDEO_ID.test(id) ? id : null
}
