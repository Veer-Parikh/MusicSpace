import { PLAYBACK_LABELS } from '../queue/playback-labels.ts'
import type { SpaceState } from '../queue/types.ts'
import styles from './NowPlaying.module.css'

export function NowPlaying({ state }: { state: SpaceState }) {
  const { current, queue, space } = state
  if (!current) {
    return (
      <section className={styles.card} aria-label="Now playing">
        <p className={styles.kicker}>Nothing playing</p>
        <p className={styles.hint}>
          {queue.length === 0 && 'Scan the code and add the first song.'}
          {queue.length === 1 && 'One song is ready to play.'}
          {queue.length > 1 && `${queue.length} songs are ready to play.`}
        </p>
      </section>
    )
  }
  const addedBy = space.members.find((m) => m.id === current.addedBy)?.name
  return (
    <section className={styles.card} aria-label="Now playing">
      {/* On a phone the cabinet has no rack. Keep the turntable beside the title. */}
      <svg className={styles.platter} viewBox="-50 -50 100 100" aria-hidden="true">
        <circle r="49" fill="#0b2728" stroke="#a3b8b7" strokeWidth="2" />
        <circle r="46" fill="#131618" />
        {[43, 39, 35, 31, 27].map((r) => <circle key={r} r={r} stroke="#393d40" fill="none" />)}
        <path fill="#ffffff24" d="M0 0L-41 -20A46 46 0 0 1 -19 -42ZM0 0L41 20A46 46 0 0 1 19 42Z" />
        <g className={styles.label} data-turning={space.playback === 'playing'}>
          <circle r="21" fill={current.colours[0]} />
          <path d="M-21 0A21 21 0 0 1 21 0Z" fill={current.colours[1]} />
          <path d="M-12 -7H12M-7 -11H7" stroke="#fff9" strokeWidth="2" />
        </g>
        <circle r="4" fill="#c9ced1" stroke="#1b1a17" />
      </svg>
      <p className={styles.kicker}>{PLAYBACK_LABELS[space.playback]}</p>
      <h2 className={styles.title} title={current.title} dir="auto">
        {current.title}
      </h2>
      <p className={styles.channel} dir="auto">
        {current.channel}
      </p>
      {addedBy && <p className={styles.hint}>Picked by {addedBy}</p>}
    </section>
  )
}
