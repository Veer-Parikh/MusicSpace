import styles from './CodeKeys.module.css'

/** The join code as a row of selection keys. */
export function CodeKeys({ code, large = false }: { code: string; large?: boolean }) {
  const characters = code.split('')
  return (
    <p className={styles.keys} data-large={large}>
      <span className="sr-only">Join code {characters.join(' ')}</span>
      {characters.map((character, i) => (
        <kbd key={i} aria-hidden="true">
          {character}
        </kbd>
      ))}
    </p>
  )
}
