import type { ReactNode } from 'react'
import { Key } from '@/components/Key.tsx'
import type { LiveSpace, SpaceSession } from './space-session.ts'
import styles from './SpaceNotice.module.css'

export function Notice({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className={styles.notice} role="status">
      <strong>{title}</strong>
      {children}
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  )
}

interface SpaceNoticeProps {
  live: LiveSpace
  isConnected: boolean
  session: SpaceSession
}

/** The one thing most worth knowing right now, if there is anything. */
export function SpaceNotice({ live, isConnected, session }: SpaceNoticeProps) {
  const { clock, isHost, queue } = live
  const run = (work: () => Promise<unknown>) => () => void session.attempt(work)

  if (!isConnected) return <Notice title="Reconnecting">You are offline. This will catch up by itself.</Notice>
  switch (clock.trouble) {
    case 'old-queue':
      return isHost ? (
        <Notice
          title="These songs are from an earlier day"
          actions={
            <>
              <Key tone="lamp" onClick={run(session.api.keepQueue)}>
                Keep them
              </Key>
              <Key onClick={run(session.api.clearQueue)}>Clear the queue</Key>
            </>
          }
        >
          Nothing plays until you choose.
        </Notice>
      ) : (
        <Notice title="Waiting for the host">There are songs here from an earlier day. The host is choosing whether to keep them.</Notice>
      )
    case 'room-lost':
      return (
        <Notice
          title="The big screen has dropped out"
          actions={isHost && <Key onClick={run(session.api.carryOnWithoutRoom)}>Carry on without it</Key>}
        >
          The music is paused, and carries on from the same place when the screen is back.
        </Notice>
      )
    case 'stage-hidden':
      return <Notice title="The player is hidden">The next song starts when its tab or window can be seen again. YouTube asks for this.</Notice>
    case 'songs-failing':
      return <Notice title="Three songs in a row would not play">That is usually the connection. We are trying one song a minute.</Notice>
    case 'player-setup':
      return (
        <Notice title="YouTube is refusing to play videos here" actions={isHost && <Key onClick={run(session.api.resume)}>Try again</Key>}>
          Something is wrong with how this site is set up. No songs were lost.
        </Notice>
      )
    case 'player-missing':
      return (
        <Notice title="The YouTube player couldn’t start" actions={isHost && <Key onClick={run(session.api.resume)}>Try again</Key>}>
          Check the connection and make sure YouTube is allowed on this screen. The queue is safe.
        </Notice>
      )
    case null:
      // Playing without a lead is a lead that has dropped out for a moment.
      if (clock.lead || clock.state === 'playing' || queue.length === 0) return null
      return isHost ? (
        <Notice title="Nothing is playing this yet">Open this space on a big screen, or listen on this device.</Notice>
      ) : (
        <Notice title="Waiting for the music to start">Keep adding songs. They play once the host is ready.</Notice>
      )
  }
}
