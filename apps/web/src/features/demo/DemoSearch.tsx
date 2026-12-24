'use client'

import type { AddOutcome } from '@musicspace/contracts'
import { useId, useState } from 'react'
import { SearchBox, SearchResult } from '../remote/SearchBox.tsx'
import { sampleArt } from './art.ts'
import { SAMPLES } from './samples.ts'

const OUTCOMES: Record<AddOutcome, string> = {
  added: 'Added to the queue.',
  voted: 'Already in the queue, so you voted for it.',
  'already-voted': 'Already in the queue, with your vote.',
}

/** Finds sample songs in the demo. Nothing is sent anywhere. */
export function DemoSearch({ onAdd }: { onAdd(sampleId: string): AddOutcome }) {
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const listId = useId()
  const words = query.trim().toLowerCase()
  const matches = words ? SAMPLES.filter((s) => `${s.title} ${s.channel}`.toLowerCase().includes(words)).slice(0, 6) : []
  return (
    <SearchBox value={query} onChange={setQuery} label="Search the sample songs" message={message} listId={listId}>
      {words && matches.length === 0 && <p>No sample song matches “{query.trim()}”.</p>}
      {matches.map((sample) => (
        <SearchResult
          key={sample.id}
          title={sample.title}
          channel={sample.channel}
          thumbnailUrl={sampleArt(sample)}
          durationSeconds={sample.durationSeconds}
          onAdd={() => {
            setMessage(OUTCOMES[onAdd(sample.id)])
            setQuery('')
          }}
        />
      ))}
    </SearchBox>
  )
}
