'use client'

import type { Entry } from '@musicspace/contracts'
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { PLAYBACK_LABELS } from '../queue/playback-labels.ts'
import { QueueList } from '../queue/QueueList.tsx'
import { isLongTitle } from '../queue/TitleStrip.tsx'
import type { HostActions, QueueActions, SpaceState } from '../queue/types.ts'
import styles from './Remote.module.css'

const TABS = [
  { id: 'queue', label: 'Queue' },
  { id: 'mine', label: 'Mine' },
  { id: 'played', label: 'Played' },
] as const
type TabId = (typeof TABS)[number]['id']

export interface RemoteProps {
  state: SpaceState
  viewerId: string
  actions: QueueActions & { addAgain(entry: Entry): void }
  host?: HostActions
  /** The search box and its results. */
  search: ReactNode
  /** Songs that have finished, latest first. */
  played: readonly Entry[]
  notice?: ReactNode
  /** The personal speaker, when this person listens on their own device. */
  speaker?: ReactNode
  menu?: ReactNode
}

/** The phone view: what's on, find a song, vote. */
export function Remote({ state, viewerId, actions, host, search, played, notice, speaker, menu }: RemoteProps) {
  const [tab, setTab] = useState<TabId>('queue')
  const tabs = useRef<HTMLDivElement>(null)
  const { space, queue, current } = state
  const present = space.members.filter((m) => m.isConnected).length
  const mine = queue.filter((entry) => entry.addedBy === viewerId)
  const shown = tab === 'mine' ? mine : queue

  const vote = (entryId: string) => {
    navigator.vibrate?.(10)
    actions.vote(entryId)
  }
  const onArrow = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    const next = TABS[(TABS.findIndex((t) => t.id === tab) + step + TABS.length) % TABS.length]
    if (!next) return
    setTab(next.id)
    tabs.current?.querySelector<HTMLElement>(`#tab-${next.id}`)?.focus()
  }

  return (
    <main className={styles.remote} data-testid="remote">
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 className={styles.name} dir="auto">
            {space.name}
          </h1>
          <p className={styles.here}>{present === 1 ? 'Just you here' : `${present} here`}</p>
          {menu}
        </div>
        <section className={styles.now} aria-label="Now playing">
          {current ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={current.thumbnailUrl} alt="" className={styles.art} />
              <div className={styles.song}>
                <p className={styles.kicker}>{PLAYBACK_LABELS[space.playback]}</p>
                <h2 className={styles.title} data-long={isLongTitle(current.title)} dir="auto">
                  {current.title}
                </h2>
                <p className={styles.channel} dir="auto">
                  {current.channel}
                </p>
              </div>
            </>
          ) : (
            <p className={styles.quiet}>
              {queue.length > 0
                ? 'Nothing playing. The music starts when the host presses “Play music here” on the big screen.'
                : 'Nothing playing. The next song added plays first.'}
            </p>
          )}
        </section>
        {host && current && (
          <div className={styles.controls}>
            <button type="button" onClick={host.togglePlay}>
              {space.playback === 'paused' ? 'Play' : 'Pause'}
            </button>
            <button type="button" onClick={host.skip}>
              Skip
            </button>
          </div>
        )}
      </header>

      {notice}
      {speaker}
      {search}

      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className={styles.panel}>
        {tab !== 'played' && shown.length > 0 && (
          <QueueList
            key={tab}
            queue={shown}
            members={space.members}
            viewerId={viewerId}
            onVote={vote}
            onPlayNow={host?.playNow}
            canRemove={(entry) => host !== undefined || entry.addedBy === viewerId}
            onRemove={actions.remove}
            size="remote"
            label={tab === 'mine' ? 'Songs you added' : 'Up next'}
          />
        )}
        {tab === 'queue' && queue.length === 0 && <p className={styles.quiet}>Nothing waiting. Search for a song to play next.</p>}
        {tab === 'mine' && mine.length === 0 && <p className={styles.quiet}>You have no songs waiting. Search above to add one.</p>}
        {tab === 'played' &&
          (played.length > 0 ? (
            <ol className={styles.played} aria-label="Played">
              {played.map((entry) => (
                <li key={entry.id}>
                  <div className={styles.song}>
                    <h3 data-long={isLongTitle(entry.title)} dir="auto">
                      {entry.title}
                    </h3>
                    <p className={styles.channel} dir="auto">
                      {entry.channel}
                    </p>
                  </div>
                  <button type="button" onClick={() => actions.addAgain(entry)} aria-label={`Add again: ${entry.title}`}>
                    Add again
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.quiet}>Songs show up here once they have played.</p>
          ))}
      </div>

      <div ref={tabs} role="tablist" aria-label="Songs" className={styles.tabs} onKeyDown={onArrow}>
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls="tab-panel"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
          >
            {label}
            {id === 'mine' && mine.length > 0 && <span className={styles.count}>{mine.length}</span>}
          </button>
        ))}
      </div>
    </main>
  )
}
