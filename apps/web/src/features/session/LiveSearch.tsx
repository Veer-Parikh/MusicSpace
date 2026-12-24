'use client'

import { LIMITS, type Song } from '@musicspace/contracts'
import { useId, useRef, useState } from 'react'
import { messageOf } from '@/lib/request.ts'
import { ADD_MESSAGES } from '../queue/outcomes.ts'
import { SearchBox, SearchResult } from '../remote/SearchBox.tsx'
import type { SpaceSession } from './space-session.ts'

interface LiveSearchProps {
  session: SpaceSession
  isHost: boolean
}

/** Finds songs on YouTube. It asks only when sent, because searches are limited each day. */
export function LiveSearch({ session, isHost }: LiveSearchProps) {
  const [text, setText] = useState('')
  const [songs, setSongs] = useState<readonly Song[] | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [message, setMessage] = useState<{ text: string; isError: boolean }>({ text: '', isError: false })
  const latestText = useRef(text)
  const listId = useId()

  const changeText = (value: string) => {
    latestText.current = value
    setText(value)
    if (value === '') setSongs(null)
  }
  const attempt = async (work: () => Promise<string>) => {
    setMessage({ text: '', isError: false })
    try {
      setMessage({ text: await work(), isError: false })
    } catch (error) {
      setMessage({ text: messageOf(error), isError: true })
    }
  }
  const search = async () => {
    setIsSearching(true)
    await attempt(async () => {
      setSongs(null)
      const found = (await session.api.search(text)).songs
      setSongs(found)
      return found.length === 0 ? 'Nothing found. Try other words, or paste a YouTube link.' : ''
    })
    setIsSearching(false)
  }
  const add = (song: Song) =>
    attempt(async () => {
      const outcome = await session.add(song.videoId)
      // Someone may already be looking for their next song. Leave that alone.
      if (latestText.current === text) changeText('')
      return ADD_MESSAGES[outcome]
    })
  const refusalOf = (song: Song): string | undefined => {
    if (song.isLive) return 'Live streams cannot be queued.'
    if (!isHost && song.durationSeconds !== null && song.durationSeconds > LIMITS.guestSongSeconds) return 'Longer than 15 minutes.'
    return undefined
  }

  return (
    <SearchBox
      value={text}
      onChange={changeText}
      onSubmit={() => void search()}
      label="Search, or paste a YouTube link"
      isBusy={isSearching}
      message={message.text}
      isError={message.isError}
      listId={listId}
    >
      {songs && songs.length > 0 && <p>Results from YouTube</p>}
      {songs?.map((song) => (
        <SearchResult key={song.videoId} {...song} refusal={refusalOf(song)} onAdd={() => void add(song)} />
      ))}
    </SearchBox>
  )
}
