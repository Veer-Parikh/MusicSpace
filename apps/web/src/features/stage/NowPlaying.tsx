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
