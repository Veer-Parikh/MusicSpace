import styles from './BlankStrips.module.css'

/** Unprinted cards in the empty places of the panel, waiting for songs. */
export function BlankStrips({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <div className={styles.blanks} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  )
}
