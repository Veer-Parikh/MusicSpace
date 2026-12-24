import type { SpaceState } from '../queue/types.ts'
import styles from './NowPlaying.module.css'

export function NowPlaying({ state }: { state: SpaceState }) {
  const { current, space } = state
  if (!current) {
    return (
      <section className={styles.card} aria-label="Now playing">
        <p className={styles.kicker}>Nothing playing</p>
        <p className={styles.hint}>Scan the code and add the first song.</p>
      </section>
    )
  }
  const addedBy = space.members.find((m) => m.id === current.addedBy)?.name
  return (
    <section className={styles.card} aria-label="Now playing">
      <p className={styles.kicker}>{space.playback === 'paused' ? 'Paused' : 'Now playing'}</p>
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
