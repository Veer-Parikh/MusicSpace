import { OPERATOR } from '@/lib/env.ts'
import styles from './Legal.module.css'

const LABELS = { name: 'operator name', contact: 'contact address', country: 'country' }

/** A detail about whoever runs this copy. It stands out until it has been filled in. */
export function Operator({ detail }: { detail: keyof typeof OPERATOR }) {
  const value = OPERATOR[detail]
  return value ? <>{value}</> : <mark className={styles.blank}>[{LABELS[detail]} not set]</mark>
}
