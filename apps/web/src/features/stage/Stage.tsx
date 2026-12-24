'use client'

import { useRef, type ReactNode } from 'react'
import { QueueList } from '../queue/QueueList.tsx'
import type { HostActions, QueueActions, SpaceState } from '../queue/types.ts'
import { BlankStrips } from '../queue/BlankStrips.tsx'
import { CodeKeys } from './CodeKeys.tsx'
import { JukeboxView, type LevelChoice } from './JukeboxView.tsx'
import { NowPlaying } from './NowPlaying.tsx'
import { QrCode } from './QrCode.tsx'
import styles from './Stage.module.css'
import { TitleCard } from './TitleCard.tsx'
import { useRegions } from './use-regions.ts'

/** Enough cards to fill the panel on a tall screen. */
const PANEL_STRIPS = 14

export interface StageProps {
  state: SpaceState
  viewerId: string
  actions: QueueActions
  /** Given only to the host. */
  host?: HostActions
  level: LevelChoice
  /** Leave it out where there is nothing to join. */
  joinUrl?: string
  /** What fills the screen. Defaults to the song's artwork, or the join code when nothing is on. */
  screen?: ReactNode
  /** The button that starts the music on this screen. */
  start?: ReactNode
  /** Messages that need the host's attention. */
  notice?: ReactNode
  /** Small links and settings, top right. */
  toolbar?: ReactNode
}

/** The big-screen view. The page lays everything out, and the jukebox is drawn around it. */
export function Stage({ state, viewerId, actions, host, level, joinUrl, screen, start, notice, toolbar }: StageProps) {
  const stage = useRef<HTMLElement>(null)
  const regions = useRegions(stage)
  const { space, queue, current } = state
  const isPaused = space.playback === 'paused'

  return (
    <main ref={stage} className={styles.stage} data-testid="stage">
      {regions && <JukeboxView state={state} regions={regions} level={level} />}

      <header className={styles.marquee}>
        <h1 className={styles.name} dir="auto">
          {space.name}
        </h1>
        <div className={styles.fluting} data-region="fluting" />
        {toolbar && <div className={styles.toolbar}>{toolbar}</div>}
      </header>

      <div className={styles.middle}>
        <div className={styles.screenCell}>
          <div className={styles.screen} data-region="screen" data-testid="screen">
            {screen ?? (current ? <TitleCard entry={current} /> : (
              <div className={styles.welcome}>
                {joinUrl && <QrCode value={joinUrl} label={`QR code to join ${space.name}`} className={styles.welcomeQr} />}
                <div>
                  <p className={styles.welcomeText}>{queue.length === 0 ? 'Scan to add the first song' : 'Scan to add a song'}</p>
                  <CodeKeys code={space.code} large />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.now} data-stage-layout>
          <NowPlaying state={state} />
          {notice}
          {(start || (host && current)) && (
            <div className={styles.controls}>
              {start}
              {host && current && (
                <>
                  <button type="button" className={styles.control} onClick={host.togglePlay}>
                    {isPaused ? 'Play' : 'Pause'}
                  </button>
                  <button type="button" className={styles.control} onClick={host.skip}>
                    Skip
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className={styles.rack} data-region="rack" />
      <div className={styles.lamps} data-region="lamps" />

      <section className={styles.side} aria-label="Queue">
        {joinUrl && (current || screen) && (
          <div className={styles.join}>
            <QrCode value={joinUrl} label={`QR code to join ${space.name}`} className={styles.joinQr} />
            <div>
              <p className={styles.joinText}>Join from your phone</p>
              <CodeKeys code={space.code} />
            </div>
          </div>
        )}
        <div className={styles.panel} data-region="panel" tabIndex={0} role="group" aria-label="Songs up next">
          {queue.length > 0 && (
            <QueueList
              queue={queue}
              members={space.members}
              viewerId={viewerId}
              onVote={actions.vote}
              onPlayNow={host?.playNow}
              canRemove={(entry) => host !== undefined || entry.addedBy === viewerId}
              onRemove={actions.remove}
              size="stage"
            />
          )}
          {queue.length === 0 && <p className="sr-only">Nothing waiting. The next song added plays next.</p>}
          <BlankStrips count={PANEL_STRIPS - queue.length} />
        </div>
      </section>
    </main>
  )
}
