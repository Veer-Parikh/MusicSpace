import type { FormEvent, ReactNode } from 'react'
import { formatDuration } from '@/lib/format-duration.ts'
import styles from './SearchBox.module.css'

interface SearchBoxProps {
  value: string
  onChange(value: string): void
  /** Called when the form is sent. Leave it out when results follow the typing. */
  onSubmit?(): void
  label: string
  isBusy?: boolean
  message: string
  isError?: boolean
  listId: string
  children?: ReactNode
}

export function SearchBox({ value, onChange, onSubmit, label, isBusy = false, message, isError = false, listId, children }: SearchBoxProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit?.()
  }
  return (
    <form role="search" onSubmit={submit} className={styles.search}>
      <label className="sr-only" htmlFor={`${listId}-input`}>
        {label}
      </label>
      <div className={styles.row}>
        <input
          id={`${listId}-input`}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={label}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={200}
        />
        {onSubmit && (
          <button type="submit" disabled={isBusy || value.trim() === ''}>
            {isBusy ? 'Searching' : 'Search'}
          </button>
        )}
      </div>
      <p role="status" className={styles.message} data-error={isError}>
        {message}
      </p>
      <div id={listId} className={styles.results}>
        {children}
      </div>
    </form>
  )
}

interface SearchResultProps {
  title: string
  channel: string
  thumbnailUrl: string
  durationSeconds: number | null
  /** Why this song can't be added, when it can't. */
  refusal?: string
  onAdd(): void
}

export function SearchResult({ title, channel, thumbnailUrl, durationSeconds, refusal, onAdd }: SearchResultProps) {
  return (
    <article className={styles.result}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={thumbnailUrl} alt="" loading="lazy" />
      <div className={styles.text}>
        <h3 title={title} dir="auto">
          {title}
        </h3>
        <p dir="auto">
          {channel}
          {durationSeconds !== null && ` · ${formatDuration(durationSeconds)}`}
        </p>
        {refusal && <p className={styles.refusal}>{refusal}</p>}
      </div>
      <button type="button" onClick={onAdd} disabled={refusal !== undefined} aria-label={`Add ${title}`}>
        Add
      </button>
    </article>
  )
}
