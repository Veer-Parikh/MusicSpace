'use client'

import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { createDemoSpace, type DemoActions, type DemoOptions, type DemoStore } from './demo-space.ts'
import type { SpaceState } from '../queue/types.ts'

/** One demo space for the life of a component, with or without guests who vote by themselves. */
export function useDemoSpace({ guests, ...options }: DemoOptions & { guests: boolean }): SpaceState & DemoActions {
  const [store] = useState<DemoStore>(() => createDemoSpace(options))
  useEffect(() => (guests ? store.getState().startGuests() : undefined), [store, guests])
  return useStore(store)
}
