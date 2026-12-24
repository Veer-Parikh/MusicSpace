import type { CreatePlayer, PlayableSong, PlayerState } from './player.ts'

const LOADING_MS = 80
/** Like YouTube's, its news arrives a moment after the fact. */
const NEWS_MS = 40

/** Plays nothing, but keeps time like a real player. For tests, and for trying the app without YouTube. */
export const createFakePlayer: CreatePlayer = (container, events) => {
  let song: PlayableSong | null = null
  let base = 0
  let startedAt: number | null = null
  let loading: ReturnType<typeof setTimeout> | undefined
  const news = new Set<ReturnType<typeof setTimeout>>()

  const label = document.createElement('p')
  label.style.cssText = 'display:grid;place-items:center;height:100%;background:#0a0b0b;color:#c9ced1;font-size:18px'
  label.dataset.testid = 'fake-player'
  container.replaceChildren(label)

  const position = () => {
    const played = base + (startedAt === null ? 0 : (performance.now() - startedAt) / 1000)
    return Math.min(played, song?.durationSeconds ?? Number.POSITIVE_INFINITY)
  }
  const setState = (state: PlayerState) => {
    const timer = setTimeout(() => {
      news.delete(timer)
      label.dataset.state = state
      events.onState(state)
    }, NEWS_MS)
    news.add(timer)
  }
  const show = () => {
    label.textContent = song ? `Test player · ${song.videoId} · ${Math.floor(position())}` : 'Test player'
    label.dataset.video = song?.videoId ?? ''
  }
  const start = () => {
    startedAt = performance.now()
    setState('playing')
  }
  const watch = setInterval(() => {
    show()
    if (startedAt !== null && song?.durationSeconds && position() >= song.durationSeconds) {
      base = song.durationSeconds
      startedAt = null
      setState('ended')
    }
  }, 100)

  return {
    load(next, fromSeconds) {
      song = next
      base = fromSeconds
      startedAt = null
      setState('loading')
      clearTimeout(loading)
      loading = setTimeout(start, LOADING_MS)
    },
    play() {
      if (startedAt === null) start()
    },
    pause() {
      clearTimeout(loading)
      base = position()
      startedAt = null
      setState('paused')
    },
    seek(seconds) {
      base = seconds
      if (startedAt !== null) startedAt = performance.now()
    },
    position,
    destroy() {
      clearInterval(watch)
      clearTimeout(loading)
      news.forEach(clearTimeout)
      container.replaceChildren()
    },
  }
}
