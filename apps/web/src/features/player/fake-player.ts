import type { CreatePlayer, PlayableSong, PlayerState } from './player.ts'

const LOADING_MS = 80

/** Plays nothing, but keeps time like a real player. For tests, and for trying the app without YouTube. */
export const createFakePlayer: CreatePlayer = (container, events) => {
  let song: PlayableSong | null = null
  let base = 0
  let startedAt: number | null = null
  const timers = new Set<ReturnType<typeof setTimeout>>()

  const label = document.createElement('p')
  label.style.cssText = 'display:grid;place-items:center;height:100%;background:#0a0b0b;color:#c9ced1;font-size:18px'
  label.dataset.testid = 'fake-player'
  container.replaceChildren(label)

  const position = () => {
    const played = base + (startedAt === null ? 0 : (performance.now() - startedAt) / 1000)
    return Math.min(played, song?.durationSeconds ?? Number.POSITIVE_INFINITY)
  }
  const setState = (state: PlayerState) => {
    label.dataset.state = state
    events.onState(state)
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
      const timer = setTimeout(() => {
        timers.delete(timer)
        start()
      }, LOADING_MS)
      timers.add(timer)
    },
    play() {
      if (startedAt === null) start()
    },
    pause() {
      timers.forEach(clearTimeout)
      timers.clear()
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
      timers.forEach(clearTimeout)
      container.replaceChildren()
    },
  }
}
