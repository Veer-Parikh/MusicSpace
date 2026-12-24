'use client'

import type { ReactNode } from 'react'
import { ADD_MESSAGES } from '../queue/outcomes.ts'
import { Remote } from '../remote/Remote.tsx'
import { LiveSearch } from './LiveSearch.tsx'
import { Message } from './Message.tsx'
import { PersonalSpeaker } from './PersonalSpeaker.tsx'
import { SpaceMenu } from './SpaceMenu.tsx'
import { SpaceNotice } from './SpaceNotice.tsx'
import type { LiveSpace, SessionState, SpaceSession } from './space-session.ts'

export interface LiveViewProps extends SessionState {
  live: LiveSpace
  session: SpaceSession
  joinUrl: string
  /** The button that changes between the big screen and the remote, where both fit. */
  viewSwitch: ReactNode
}

/** The phone remote, connected to a real space. */
export function LiveRemote({ live, session, isConnected, speaker, message, joinUrl, viewSwitch }: LiveViewProps) {
  const played = live.space.entries
    .filter(({ status }) => status === 'played' || status === 'skipped' || status === 'unplayable')
    .reverse()
  const addAgain = (videoId: string) => session.attempt(async () => session.say(ADD_MESSAGES[await session.add(videoId)]))
  return (
    <>
      <Remote
        state={live}
        viewerId={live.viewerId}
        actions={{ vote: session.vote, remove: session.remove, addAgain: (entry) => void addAgain(entry.videoId) }}
        host={live.isHost ? session : undefined}
        search={<LiveSearch session={session} isHost={live.isHost} />}
        played={played}
        notice={<SpaceNotice live={live} isConnected={isConnected} session={session} />}
        speaker={<PersonalSpeaker live={live} session={session} isOn={speaker === 'personal'} />}
        menu={
          <SpaceMenu live={live} session={session} joinUrl={joinUrl}>
            {viewSwitch}
          </SpaceMenu>
        }
      />
      <Message message={message} place="remote" />
    </>
  )
}
