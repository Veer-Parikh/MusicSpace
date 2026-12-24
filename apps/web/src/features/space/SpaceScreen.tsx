'use client'

import type { ErrorCode } from '@musicspace/contracts'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Key, KeyLink } from '@/components/Key.tsx'
import { Page } from '@/components/Page.tsx'
import { useMedia } from '@/lib/use-media.ts'
import { LiveRemote } from '../session/LiveRemote.tsx'
import menuStyles from '../session/SpaceMenu.module.css'
import { useSpaceSession } from '../session/use-space-session.ts'

// The stage brings the 3D jukebox with it, so phones never download it.
const LiveStage = dynamic(() => import('../stage/LiveStage.tsx').then((m) => m.LiveStage), {
  ssr: false,
  loading: () => <Opening />,
})

const VIEW_OF_SPEAKER = { room: 'stage', personal: 'remote' } as const
const MUST_JOIN: ReadonlySet<ErrorCode> = new Set(['not-signed-in', 'not-a-member'])

/** A space, as the big screen or the phone remote. */
export function SpaceScreen({ code }: { code: string }) {
  const router = useRouter()
  const params = useSearchParams()
  const { session, ...state } = useSpaceSession(code)
  const { live, refusal, closed } = state
  const fitsStage = useMedia('(min-width: 640px)')
  const isWide = useMedia('(min-width: 1024px)')
  const mustJoin = refusal !== null && MUST_JOIN.has(refusal.code)

  useEffect(() => {
    if (mustJoin) router.replace(`/j/${code}`)
  }, [mustJoin, code, router])
  const name = live?.space.name
  useEffect(() => {
    if (name) document.title = `${name} · MusicSpace`
  }, [name])

  if (closed) {
    return (
      <Ending title={closed === 'deleted' ? 'This space has been deleted' : 'The host has removed you'}>
        {closed === 'deleted' ? 'The host deleted it, along with its queue.' : 'You can’t come back to this space from this browser.'}
      </Ending>
    )
  }
  if (refusal && !mustJoin) {
    return (
      <Ending title={refusal.code === 'not-found' ? 'No space has that code' : 'You can’t open this space'} canRetry={refusal.code === 'space-full'}>
        {refusal.message}
      </Ending>
    )
  }
  if (!live) return <Opening />

  const asked = params.get('view')
  const suggested = fitsStage && (asked === 'stage' || (asked !== 'remote' && live.isHost && isWide)) ? 'stage' : 'remote'
  // The player lives in the view, so a screen that is playing keeps its view when the window changes size.
  const view = state.speaker ? VIEW_OF_SPEAKER[state.speaker] : suggested
  const show = (next: 'stage' | 'remote') => {
    // The room's music belongs to the big screen, and a personal player to the remote.
    if (state.speaker) session.stopSpeaker()
    router.replace(`/s/${code}?view=${next}`, { scroll: false })
  }
  const shared = {
    ...state,
    live,
    session,
    joinUrl: `${window.location.origin}/j/${code}`,
    viewSwitch: fitsStage && (
      <section className={menuStyles.section} aria-label="View">
        <h3>View</h3>
        {view === 'stage' ? (
          <Key onClick={() => show('remote')}>Show the remote</Key>
        ) : (
          <Key onClick={() => show('stage')}>Show the jukebox</Key>
        )}
      </section>
    ),
  }
  return view === 'stage' ? <LiveStage {...shared} /> : <LiveRemote {...shared} />
}

const SLOW_MS = 8000

function Opening() {
  const [isSlow, setIsSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <p role="status" className="text-xl">
        {isSlow ? 'MusicSpace is slow to answer. Check your connection. This keeps trying by itself.' : 'Opening the space'}
      </p>
    </div>
  )
}

function Ending({ title, canRetry = false, children }: { title: string; canRetry?: boolean; children: string }) {
  return (
    <Page title={title} width="narrow">
      <p className="mb-6 text-lg">{children}</p>
      <div className="flex flex-wrap gap-3">
        {canRetry && (
          <Key tone="lamp" onClick={() => window.location.reload()}>
            Try again
          </Key>
        )}
        <KeyLink href="/">Go to the front page</KeyLink>
      </div>
    </Page>
  )
}
