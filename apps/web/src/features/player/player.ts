export type PlayerState = 'loading' | 'playing' | 'paused' | 'ended'

export interface PlayableSong {
  videoId: string
  durationSeconds: number | null
}

/** What the rest of the app needs from a video player. */
export interface Player {
  /** Shows a video and plays it from this point. */
  load(song: PlayableSong, fromSeconds: number): void
  play(): void
  pause(): void
  seek(seconds: number): void
  position(): number
  destroy(): void
}

export interface PlayerEvents {
  onState(state: PlayerState): void
  /** With one of YouTube's error numbers. */
  onError(code: number): void
  /** The browser won't start sound until someone presses play in the video itself. */
  onBlocked(): void
  /** The player itself could not be loaded. */
  onUnavailable(): void
}

export type CreatePlayer = (container: HTMLElement, events: PlayerEvents) => Player
