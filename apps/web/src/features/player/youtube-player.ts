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
  api ??= new Promise<YouTubeApi>((resolve, reject) => {
    const fail = () => {
      api = null
      reject(new Error('The YouTube player could not be loaded'))
    }
    const timer = setTimeout(fail, LOAD_TIMEOUT_MS)
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer)
      if (window.YT) resolve(window.YT)
      else fail()
    }
    const script = document.createElement('script')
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

  loadApi().then(
    (YT) => {
      if (isDestroyed) return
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
            isReady = true
            onReady?.()
          },
          onStateChange: ({ data }) => {
            const state = STATES[data]
            if (state) events.onState(state)
          },
          onError: ({ data }) => events.onError(data),
          onAutoplayBlocked: () => events.onBlocked(),
        },
      })
    },
    () => {
      if (!isDestroyed) events.onUnavailable()
    },
  )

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
      player?.destroy()
      container.replaceChildren()
    },
  }
}
