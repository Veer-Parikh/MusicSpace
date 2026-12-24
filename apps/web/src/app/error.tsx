'use client'

import { useEffect } from 'react'
import { Key } from '@/components/Key.tsx'
import { Page } from '@/components/Page.tsx'

export default function ErrorPage({ error }: { error: Error }) {
  useEffect(() => console.error(error), [error])
  return (
    <Page title="Something broke on this page" width="narrow">
      <p className="mb-6 text-lg">The queue is safe. Loading the page again usually fixes it.</p>
      <Key tone="lamp" onClick={() => window.location.reload()}>
        Load it again
      </Key>
    </Page>
  )
}
