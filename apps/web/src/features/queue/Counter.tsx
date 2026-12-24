import styles from './Counter.module.css'

const DIGITS = '0123456789'.split('')

/** Vote count that rolls over like the counter on a machine. Hidden from screen readers: its button says the number. */
export function Counter({ value }: { value: number }) {
  const digits = String(value).padStart(2, '0').split('')
  return (
    <span className={styles.counter} aria-hidden="true">
      {digits.map((digit, place) => (
        <span key={digits.length - place} className={styles.window}>
          <span className={styles.wheel} style={{ transform: `translateY(${-Number(digit) * 10}%)` }}>
            {DIGITS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  )
}
