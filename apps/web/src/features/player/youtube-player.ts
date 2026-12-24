import type { CreatePlayer, PlayerState } from './player.ts'

/** The parts of YouTube's IFrame Player API that are used here. */
interface YouTubePlayer {
  loadVideoById(options: { videoId: string; startSeconds: number }): void
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  destroy(): void
}
interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      width: string
      height: string
      host: string
      playerVars: Record<string, string | number>
      events: {
        onReady(): void
        onStateChange(event: { data: number }): void
        onError(event: { data: number }): void
        onAutoplayBlocked(): void
      }
    },
  ) => YouTubePlayer
}
declare global {
  interface Window {
    YT?: YouTubeApi
    onYouTubeIframeAPIReady?: () => void
  }
}

const SCRIPT_URL = 'https://www.youtube.com/iframe_api'
const LOAD_TIMEOUT_MS = 15_000
/** YouTube's own state numbers. Cued (5) and unstarted (-1) mean a video is on its way. */
const STATES: Record<number, PlayerState> = { [-1]: 'loading', 0: 'ended', 1: 'playing', 2: 'paused', 3: 'loading', 5: 'loading' }

let api: Promise<YouTubeApi> | null = null

function loadApi(): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  api ??= new Promise<YouTubeApi>((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => {
      clearTimeout(timer)
      script.remove()
      script.onerror = null
      window.onYouTubeIframeAPIReady = undefined
      api = null
      reject(new Error('The YouTube player could not be loaded'))
    }
    const timer = setTimeout(fail, LOAD_TIMEOUT_MS)
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer)
      script.onerror = null
      if (window.YT?.Player) resolve(window.YT)
      else fail()
    }
    script.src = SCRIPT_URL
    script.onerror = fail
    document.head.append(script)
  })
  return api
}

export const createYouTubePlayer: CreatePlayer = (container, events) => {
  let player: YouTubePlayer | null = null
  let isReady = false
  let isDestroyed = false
  /** What to do once the player is ready. Only the latest matters. */
  let onReady: (() => void) | null = null
  const whenReady = (work: () => void) => {
    if (isReady) work()
    else onReady = work
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  let attempt = 0
  const initialize = async () => {
    const id = ++attempt
    const active = () => !isDestroyed && attempt === id
    const retry = () => {
      if (!active()) return
      clearTimeout(timer)
      ++attempt // ignore delayed events from this instance
      player?.destroy()
      player = null
      container.replaceChildren()
      if (id === 1) timer = setTimeout(() => void initialize(), 1000)
      else events.onUnavailable()
    }
    try {
      const YT = await loadApi()
      if (!active()) return
      timer = setTimeout(retry, LOAD_TIMEOUT_MS)
      // YouTube replaces the element it is given, so give it one React doesn't know about.
      const target = document.createElement('div')
      container.replaceChildren(target)
      player = new YT.Player(target, {
        width: '100%',
        height: '100%',
        host: 'https://www.youtube-nocookie.com',
        playerVars: { playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: () => {
            if (!active()) return
            clearTimeout(timer)
            isReady = true
            onReady?.()
            onReady = null
          },
          onStateChange: ({ data }) => {
            const state = STATES[data]
            if (active() && state) events.onState(state)
          },
          onError: ({ data }) => active() && events.onError(data),
          onAutoplayBlocked: () => active() && events.onBlocked(),
        },
      })
    } catch {
      retry()
    }
  }
  void initialize()

  return {
    load: ({ videoId }, startSeconds) => whenReady(() => player?.loadVideoById({ videoId, startSeconds })),
    play: () => {
      if (isReady) player?.playVideo()
    },
    pause: () => {
      if (isReady) player?.pauseVideo()
      else onReady = null
    },
    seek: (seconds) => {
      if (isReady) player?.seekTo(seconds, true)
    },
    position: () => (isReady ? (player?.getCurrentTime() ?? 0) : 0),
    destroy() {
      isDestroyed = true
      clearTimeout(timer)
      player?.destroy()
      container.replaceChildren()
    },
  }
}
