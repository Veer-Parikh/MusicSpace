'use client'

import { useState } from 'react'
import { Key } from '@/components/Key.tsx'
import { SPEAKER_NOTES } from '../player/notes.ts'
import { PlayerScreen } from '../player/PlayerScreen.tsx'
import type { SpeakerNote } from '../player/speaker-sync.ts'
import type { LiveViewProps } from '../session/LiveRemote.tsx'
import { Message } from '../session/Message.tsx'
import { SpaceMenu } from '../session/SpaceMenu.tsx'
import { Notice, SpaceNotice } from '../session/SpaceNotice.tsx'
import { useLevelChoice } from './level-choice.ts'
import { LevelPicker } from './LevelPicker.tsx'
import { Stage } from './Stage.tsx'

/** The big screen, connected to a real space. The host can play the music here. */
export function LiveStage({ live, session, isConnected, speaker, message, joinUrl, viewSwitch }: LiveViewProps) {
  const [level, setLevel] = useLevelChoice()
  const [note, setNote] = useState<SpeakerNote | null>(null)
  const isPlayingHere = speaker === 'room'
  const start = live.isHost && !isPlayingHere && (
    <Key tone="lamp" onClick={() => void session.startSpeaker('room')} data-testid="play-here">
      Play music here
    </Key>
  )
  return (
    <>
      <Stage
        state={live}
        viewerId={live.viewerId}
        actions={session}
        host={live.isHost ? session : undefined}
        level={level}
        joinUrl={joinUrl}
        screen={isPlayingHere && live.current ? <PlayerScreen session={session} onNote={setNote} className="h-full w-full bg-[#0a0b0b]" /> : undefined}
        start={start}
        notice={
          note && isPlayingHere && isConnected && !live.clock.trouble ? (
            <Notice title={SPEAKER_NOTES[note].title}>{SPEAKER_NOTES[note].text}</Notice>
          ) : (
            // The start button says enough before the music has begun.
            (!start || live.clock.trouble !== null || !isConnected) && <SpaceNotice live={live} isConnected={isConnected} session={session} />
          )
        }
        toolbar={
          <SpaceMenu live={live} session={session} joinUrl={joinUrl}>
            {viewSwitch}
            <LevelPicker value={level} onChange={setLevel} />
          </SpaceMenu>
        }
      />
      <Message message={message} place="stage" />
    </>
  )
}
