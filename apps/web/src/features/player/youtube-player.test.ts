import { afterEach, expect, test, vi } from 'vitest'
import type { PlayerEvents } from './player.ts'
import { createYouTubePlayer } from './youtube-player.ts'

const observer = (): PlayerEvents => ({
  onState: vi.fn(), onBlocked: vi.fn(), onError: vi.fn(), onUnavailable: vi.fn(),
})

afterEach(() => {
  vi.useRealTimers()
  delete window.YT
  delete window.onYouTubeIframeAPIReady
  document.head.querySelectorAll('script[src*="iframe_api"]').forEach((script) => script.remove())
})

test('a temporary script failure retries the player without losing the last requested song or position', async () => {
  vi.useFakeTimers()
  const events = observer()
  const player = createYouTubePlayer(document.createElement('div'), events)
  player.load({ videoId: 'first', durationSeconds: 200 }, 1)
  const script = document.head.querySelector('script[src*="iframe_api"]')
  expect(script).not.toBeNull()
  script?.dispatchEvent(new Event('error'))
  await vi.advanceTimersByTimeAsync(1000)
  expect(script?.isConnected).toBe(false)
  expect(document.head.querySelector('script[src*="iframe_api"]')).not.toBeNull()
  player.load({ videoId: 'second', durationSeconds: 150 }, 17)

  const load = vi.fn()
  const destroy = vi.fn()
  type Config = ConstructorParameters<NonNullable<Window['YT']>['Player']>[1]
  window.YT = {
    Player: class {
      constructor(_element: HTMLElement, config: Config) {
        queueMicrotask(config.events.onReady)
      }
      loadVideoById = load
      destroy = destroy
      pauseVideo = vi.fn()
      playVideo = vi.fn()
      seekTo = vi.fn()
      getCurrentTime = () => 0
    },
  }
  window.onYouTubeIframeAPIReady?.()
  await vi.advanceTimersByTimeAsync(31_000)
  expect(load).toHaveBeenCalledExactlyOnceWith({ videoId: 'second', startSeconds: 17 })
  expect(events.onError).not.toHaveBeenCalled()
  expect(events.onUnavailable).not.toHaveBeenCalled()
  player.destroy()
  expect(destroy).toHaveBeenCalledOnce()
})
