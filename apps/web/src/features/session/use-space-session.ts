'use client'

import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { useStore } from 'zustand'
import { SERVER_URL } from '@/lib/env.ts'
import { spaceApi } from './space-api.ts'
import { SpaceSession, type LiveSocket, type SessionState } from './space-session.ts'

const createSocket = (): LiveSocket =>
  io(SERVER_URL, {
    autoConnect: false,
    withCredentials: true,
    // Some networks block WebSockets, so it falls back to ordinary requests.
    transports: ['websocket', 'polling'],
    tryAllTransports: true,
    // The room waits ten seconds for a lead, so don't spend five of them between two attempts.
    reconnectionDelayMax: 2000,
  })

/** Connects to a space for as long as the component is on the page. */
export function useSpaceSession(code: string): SessionState & { session: SpaceSession } {
  const [session] = useState(
    () => new SpaceSession(code, createSocket(), spaceApi(code)),
  )
  useEffect(() => {
    const watchPage = () => session.setPageVisible(document.visibilityState === 'visible')
    watchPage()
    document.addEventListener('visibilitychange', watchPage)
    session.connect()
    return () => {
      document.removeEventListener('visibilitychange', watchPage)
      session.disconnect()
    }
  }, [session])
  return { ...useStore(session.store), session }
}
