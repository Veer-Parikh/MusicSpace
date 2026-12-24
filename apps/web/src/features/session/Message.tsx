'use client'

import { useEffect, useState } from 'react'
import type { SessionState } from './space-session.ts'
import styles from './Message.module.css'

const SHOWN_MS = 5000

/** Short news, such as an action that didn't work. It clears by itself. */
export function Message({ message, place }: { message: SessionState['message']; place: 'stage' | 'remote' }) {
  const [clearedId, setClearedId] = useState(0)
  const id = message?.id ?? 0
  useEffect(() => {
    if (id === 0) return
    const timer = setTimeout(() => setClearedId(id), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [id])
  return (
    <div className={styles.holder} data-place={place} role="status">
      {message && id !== clearedId && (
        <p key={id} className={styles.message}>
          {message.text}
        </p>
      )}
    </div>
  )
}
