'use client'

import type { Entry, Member } from '@musicspace/contracts'
import { useRef } from 'react'
import { TitleStrip } from './TitleStrip.tsx'
import { useReorder } from './use-reorder.ts'

export interface QueueListProps {
  queue: readonly Entry[]
  members: readonly Member[]
  viewerId: string
  onVote(entryId: string): void
  onPlayNow?(entryId: string): void
  canRemove?(entry: Entry): boolean
  onRemove?(entryId: string): void
  size: 'stage' | 'remote'
  label?: string
}

export function QueueList({ queue, members, viewerId, onVote, onPlayNow, canRemove, onRemove, size, label = 'Up next' }: QueueListProps) {
  const list = useRef<HTMLOListElement>(null)
  useReorder(list, queue.map((entry) => entry.id).join())
  return (
    <ol ref={list} aria-label={label} className="relative flex flex-col gap-2">
      {queue.map((entry) => (
        <li key={entry.id} data-id={entry.id}>
          <TitleStrip
            entry={entry}
            addedByName={members.find((m) => m.id === entry.addedBy)?.name ?? null}
            hasVoted={entry.voterIds.includes(viewerId)}
            onVote={() => onVote(entry.id)}
            onPlayNow={onPlayNow && (() => onPlayNow(entry.id))}
            onRemove={onRemove && canRemove?.(entry) ? () => onRemove(entry.id) : undefined}
            size={size}
          />
        </li>
      ))}
    </ol>
  )
}
