import Link from 'next/link'
import type { ReactNode } from 'react'
import { RecordSleeve } from './RecordSleeve.tsx'
import styles from './Page.module.css'

interface PageProps {
  title?: ReactNode
  width?: 'narrow' | 'text' | 'wide'
  aside?: ReactNode
  children: ReactNode
}

/** Every page that isn't a space: name at the top, small print at the bottom. */
export function Page({ title, width = 'wide', aside, children }: PageProps) {
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <Link href="/" className={styles.wordmark}>
          MusicSpace
        </Link>
        {aside}
      </header>
      <main className={styles.main} data-width={width}>
        {width === 'narrow' && <RecordSleeve />}
        {title && <h1>{title}</h1>}
        {children}
      </main>
      <SmallPrint />
    </div>
  )
}

export function SmallPrint() {
  return (
    <footer className={styles.foot}>
      <p>Music and videos play through YouTube.</p>
      <Link href="/terms">Terms</Link>
      <Link href="/privacy">Privacy</Link>
    </footer>
  )
}
