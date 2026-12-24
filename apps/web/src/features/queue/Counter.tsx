import styles from './Counter.module.css'

const DIGITS = '0123456789'.split('')

/**
 * Vote count that rolls over like the counter on a machine. The digits are drawn by
 * CSS, so screen readers and voice control use the number in the button's label.
 */
export function Counter({ value }: { value: number }) {
  const digits = String(value).padStart(2, '0').split('')
  return (
    <span className={styles.counter} aria-hidden="true">
      {digits.map((digit, place) => (
        <span key={digits.length - place} className={styles.window}>
          <span className={styles.wheel} style={{ transform: `translateY(${-Number(digit) * 10}%)` }}>
            {DIGITS.map((d) => (
              <span key={d} data-digit={d} />
            ))}
          </span>
        </span>
      ))}
    </span>
  )
}
