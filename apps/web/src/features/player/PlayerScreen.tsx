'use client'

import { useEffect, useRef } from 'react'
import { useStore } from 'zustand'
import { USES_FAKE_PLAYER } from '@/lib/env.ts'
import type { SpaceSession } from '../session/space-session.ts'
import { createFakePlayer } from './fake-player.ts'
import { SpeakerSync, type SpeakerNote } from './speaker-sync.ts'
import { useWakeLock } from './use-wake-lock.ts'
import { createYouTubePlayer } from './youtube-player.ts'

const createPlayer = USES_FAKE_PLAYER ? createFakePlayer : createYouTubePlayer
const REPORT_EVERY_MS = 2000

interface PlayerScreenProps {
  session: SpaceSession
  onNote(note: SpeakerNote | null): void
  className?: string
}

/** The video, kept in step with the space. Nothing may ever be drawn on top of it. */
export function PlayerScreen({ session, onNote, className }: PlayerScreenProps) {
  const container = useRef<HTMLDivElement>(null)
  const note = useRef(onNote)
  // A disconnected lead must not keep playing or report a stale time on return.
  // A server reload also needs a fresh iframe if initialization never finished.
  const generation = useStore(session.store, (state) =>
    state.isConnected && state.live?.clock.trouble !== 'player-setup' ? state.reloads : null,
  )
  useEffect(() => {
    note.current = onNote
  }, [onNote])
  useWakeLock()

  useEffect(() => {
    const element = container.current
    if (!element || generation === null) return
    const sync = new SpeakerSync(
      createPlayer(element, {
        onState: (state) => sync.handleState(state),
        onError: (code) => sync.handleError(code),
        onBlocked: () => note.current('press-play'),
        onUnavailable: () => sync.handleUnavailable(),
      }),
      {
        report: (report) => session.report(report),
        ended: (entryId) => session.ended(entryId),
        failed: (entryId, code) => session.failed(entryId, code),
        note: (value) => note.current(value),
        resume: () => void session.attempt(session.api.resume),
      },
      () => performance.now(),
    )

    const update = () => {
      const { live, isVisible, isConnected, reloads } = session.store.getState()
      if (!live || !isConnected || reloads !== generation) return
      const { current, clock, clockAt, isLead, isHost } = live
      sync.update({
        clock,
        clockAt,
        song: current && { entryId: current.id, videoId: current.videoId, durationSeconds: current.durationSeconds },
        isLead,
        isVisible,
        canResume: isHost,
      })
    }

    const stopListening = session.store.subscribe(update)
    const watcher = new IntersectionObserver(
      ([entry]) => {
        session.setPlayerInView((entry?.intersectionRatio ?? 0) > 0.5)
      },
      { threshold: [0, 0.51, 1] },
    )
    watcher.observe(element)
    const timer = setInterval(() => sync.tick(), REPORT_EVERY_MS)
    update()

    return () => {
      stopListening()
      watcher.disconnect()
      clearInterval(timer)
      sync.destroy()
      session.setPlayerInView(true)
    }
  }, [session, generation])

  return <div ref={container} className={className} data-testid="player" data-keep-clear />
}
