'use client'

import { useState } from 'react'
import { Key, QuietButton } from '@/components/Key.tsx'
import { SPEAKER_NOTES } from '../player/notes.ts'
import { PlayerScreen } from '../player/PlayerScreen.tsx'
import type { SpeakerNote } from '../player/speaker-sync.ts'
import { Notice } from './SpaceNotice.tsx'
import styles from './PersonalSpeaker.module.css'
import type { LiveSpace, SpaceSession } from './space-session.ts'

interface PersonalSpeakerProps {
  live: LiveSpace
  session: SpaceSession
  isOn: boolean
}

/** Lets someone who isn't in the room hear the music on their own device. */
export function PersonalSpeaker({ live, session, isOn }: PersonalSpeakerProps) {
  const [isAsking, setIsAsking] = useState(false)
  const [note, setNote] = useState<SpeakerNote | null>(null)

  if (isOn) {
    return (
      <section className={styles.speaker} aria-label="Listening on this device">
        {live.current && <PlayerScreen session={session} onNote={setNote} className={styles.screen} />}
        <div className={styles.bar}>
          <p>{live.current ? 'Playing on this device' : 'Ready. The next song plays on this device.'}</p>
          <QuietButton onClick={() => session.stopSpeaker()}>Stop listening</QuietButton>
        </div>
        {note && !live.clock.trouble && <Notice title={SPEAKER_NOTES[note].title}>{SPEAKER_NOTES[note].text}</Notice>}
      </section>
    )
  }
  if (isAsking) {
    return (
      <div className={styles.ask}>
        <p>This is for listening from somewhere else. In the same room as the jukebox you would hear everything twice.</p>
        <div>
          <Key
            tone="lamp"
            onClick={() => {
              setIsAsking(false)
              void session.startSpeaker('personal')
            }}
          >
            Listen here
          </Key>
          <Key onClick={() => setIsAsking(false)}>Not now</Key>
        </div>
      </div>
    )
  }
  return (
    <div>
      <QuietButton onClick={() => setIsAsking(true)}>Not in the room? Listen on this device</QuietButton>
    </div>
  )
}
