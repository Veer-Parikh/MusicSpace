'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { keepOffVideo } from '@/components/place-clear.ts'
import type { SessionState } from './space-session.ts'
import styles from './Message.module.css'

const SHOWN_MS = 5000

/** Short news, such as an action that didn't work. It clears by itself. */
export function Message({ message, place }: { message: SessionState['message']; place: 'stage' | 'remote' }) {
  const [clearedId, setClearedId] = useState(0)
  const words = useRef<HTMLParagraphElement>(null)
  const id = message?.id ?? 0
  const shown = id !== clearedId && message !== null
  useLayoutEffect(() => {
    const element = words.current
    if (!element || !shown) return
    const place = () => keepOffVideo(element)
    place()
    const observer = new ResizeObserver(place)
    observer.observe(element)
    const video = document.querySelector('[data-keep-clear]')
    if (video) observer.observe(video)
    window.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
    }
  }, [id, shown])
  useEffect(() => {
    if (id === 0) return
    const timer = setTimeout(() => setClearedId(id), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [id])
  return (
    <div className={styles.holder} data-place={place} role="status">
      {shown && message && (
        <p key={id} ref={words} className={styles.message}>
          {message.text}
        </p>
      )}
    </div>
  )
}
