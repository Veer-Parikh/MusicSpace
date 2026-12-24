'use client'

import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { useStore } from 'zustand'
import { SERVER_URL } from '@/lib/env.ts'
import { spaceApi } from './space-api.ts'
import { SpaceSession, type SessionState } from './space-session.ts'

/** Connects to a space for as long as the component is on the page. */
export function useSpaceSession(code: string): SessionState & { session: SpaceSession } {
  const [session] = useState(
    () => new SpaceSession(code, io(SERVER_URL, { autoConnect: false, withCredentials: true, transports: ['websocket', 'polling'] }), spaceApi(code)),
  )
  useEffect(() => {
    session.connect()
    return () => session.disconnect()
  }, [session])
  return { ...useStore(session.store), session }
}
