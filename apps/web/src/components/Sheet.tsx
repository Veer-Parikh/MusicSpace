'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { placeClear } from './place-clear.ts'
import { QuietButton } from './Key.tsx'
import styles from './Sheet.module.css'

interface SheetProps {
  title: string
  isOpen: boolean
  onClose(): void
  children: ReactNode
}

/** A panel over the page. The browser's own dialog keeps focus inside and closes on Escape. */
export function Sheet({ title, isOpen, onClose, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    if (isOpen && !element?.open) element?.showModal()
    if (!isOpen && element?.open) element.close()
    if (!isOpen || !element) return
    const place = () => placeClear(element)
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [isOpen])
  return (
    <dialog
      ref={dialog}
      className={styles.sheet}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      {isOpen && (
        <>
          <div className={styles.head}>
            <h2>{title}</h2>
            <QuietButton onClick={onClose}>Close</QuietButton>
          </div>
          {children}
        </>
      )}
    </dialog>
  )
}
