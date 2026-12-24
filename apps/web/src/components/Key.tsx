import Link from 'next/link'
import type { ComponentProps } from 'react'
import styles from './Key.module.css'

type Tone = 'paper' | 'lamp' | 'red'

export function Key({ tone = 'paper', className = '', type = 'button', ...props }: ComponentProps<'button'> & { tone?: Tone }) {
  return <button type={type} className={`${styles.key} ${className}`} data-tone={tone} {...props} />
}

export function KeyLink({ tone = 'paper', className = '', ...props }: ComponentProps<typeof Link> & { tone?: Tone }) {
  return <Link className={`${styles.key} ${className}`} data-tone={tone} {...props} />
}

/** For actions that shouldn't compete with the main one. */
export function QuietButton({ className = '', type = 'button', ...props }: ComponentProps<'button'>) {
  return <button type={type} className={`${styles.quiet} ${className}`} {...props} />
}
