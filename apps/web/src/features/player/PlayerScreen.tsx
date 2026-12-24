'use client'

import { useEffect, useRef } from 'react'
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
  useEffect(() => {
    note.current = onNote
  }, [onNote])
  useWakeLock()

  useEffect(() => {
    const element = container.current
    if (!element) return
    const sync = new SpeakerSync(
      createPlayer(element, {
        onState: (state) => sync.handleState(state),
        onError: (code) => sync.handleError(code),
        onBlocked: () => note.current('press-play'),
        onUnavailable: () => note.current('no-player'),
      }),
      {
        report: (report) => session.report(report),
        ended: (entryId) => session.ended(entryId),
        failed: (entryId, code) => session.failed(entryId, code),
        note: (value) => note.current(value),
      },
      () => performance.now(),
    )

    let isInView = true
    let { reloads } = session.store.getState()
    const update = () => {
      const { live } = session.store.getState()
      if (!live) return
      const { current, clock, clockAt, isLead } = live
      const isVisible = isInView && document.visibilityState === 'visible'
      session.setVisible(isVisible)
      sync.update({
        clock,
        clockAt,
        song: current && { entryId: current.id, videoId: current.videoId, durationSeconds: current.durationSeconds },
        isLead,
        isVisible,
      })
    }

    const stopListening = session.store.subscribe((state) => {
      update()
      if (state.reloads === reloads) return
      reloads = state.reloads
      sync.reload()
    })
    const watcher = new IntersectionObserver(
      ([entry]) => {
        isInView = (entry?.intersectionRatio ?? 0) > 0.5
        update()
      },
      { threshold: [0, 0.51, 1] },
    )
    watcher.observe(element)
    document.addEventListener('visibilitychange', update)
    const timer = setInterval(() => sync.tick(), REPORT_EVERY_MS)
    update()

    return () => {
      stopListening()
      watcher.disconnect()
      document.removeEventListener('visibilitychange', update)
      clearInterval(timer)
      sync.destroy()
    }
  }, [session])

  return <div ref={container} className={className} data-testid="player" data-keep-clear />
}
