import type { PlaybackState } from '@musicspace/contracts'

export const PLAYBACK_LABELS: Record<PlaybackState, string> = {
  idle: 'Nothing playing',
  playing: 'Now playing',
  paused: 'Paused',
  interrupted: 'Waiting to play',
}
