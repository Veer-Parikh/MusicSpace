'use client'

import { DemoRemote } from './DemoRemote.tsx'
import { useDemoSpace } from './use-demo-space.ts'

export function PrototypeRemote() {
  const demo = useDemoSpace({ guests: false })
  return (
    <div className="flex min-h-dvh flex-col">
      <DemoRemote demo={demo} />
      <button type="button" className="sr-only" onClick={demo.skip} tabIndex={-1} data-testid="skip">
        Skip
      </button>
    </div>
  )
}
