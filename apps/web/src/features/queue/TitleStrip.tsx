import type { Entry } from '@musicspace/contracts'
import { Counter } from './Counter.tsx'
import styles from './TitleStrip.module.css'

export interface TitleStripProps {
  entry: Entry
  addedByName: string | null
  hasVoted: boolean
  onVote(): void
  onPlayNow?(): void
  onRemove?(): void
  size: 'stage' | 'remote'
}

/** Longer titles get smaller type, because they are always shown whole. */
export const isLongTitle = (title: string): boolean => title.length > 44

/** One song, laid out like the typed card behind a jukebox's selection buttons. */
export function TitleStrip({ entry, addedByName, hasVoted, onVote, onPlayNow, onRemove, size }: TitleStripProps) {
  const votes = entry.voterIds.length
  return (
    <article className={styles.strip} data-size={size}>
      {/* YouTube asks for thumbnails to be shown whole and unaltered. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.art} src={entry.thumbnailUrl} alt="" loading="lazy" decoding="async" />
      <div className={styles.card}>
        <h3 className={styles.title} data-testid="strip-title" data-long={isLongTitle(entry.title)} dir="auto">
          {entry.title}
        </h3>
        <p className={styles.channel}>
          <span dir="auto">{entry.channel}</span>
        </p>
        <div className={styles.foot}>
          <span className={styles.addedBy}>
            <span className={styles.prefix}>Added by </span>
            {addedByName ?? 'a guest who has left'}
          </span>
          {onPlayNow && (
            <button type="button" className={styles.quiet} onClick={onPlayNow} aria-label={`Play now: ${entry.title}`}>
              Play now
            </button>
          )}
          {onRemove && (
            <button type="button" className={styles.quiet} onClick={onRemove} aria-label={`Remove ${entry.title}`}>
              Remove
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        className={styles.key}
        aria-pressed={hasVoted}
        aria-label={`Vote for ${entry.title}, ${votes} ${votes === 1 ? 'vote' : 'votes'}`}
        onClick={onVote}
      >
        <svg viewBox="0 0 16 10" width="16" height="10" aria-hidden="true">
          <path d="M8 0l8 10H0z" fill="currentColor" />
        </svg>
        <Counter value={votes} />
      </button>
    </article>
  )
}
