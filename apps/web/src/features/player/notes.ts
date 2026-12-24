import type { SpeakerNote } from './speaker-sync.ts'

export const SPEAKER_NOTES: Record<SpeakerNote, { title: string; text: string }> = {
  'press-play': { title: 'Press play in the video', text: 'Your browser wants a tap on the video itself before it starts the sound.' },
  'cannot-play': { title: 'This video is blocked for you', text: 'You will be back in step with the next song.' },
  'no-player': { title: 'The YouTube player did not load', text: 'Check the connection, and that nothing is blocking youtube.com, then reload the page.' },
}
