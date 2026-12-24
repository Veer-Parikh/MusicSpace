import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SpaceScreen } from '@/features/space/SpaceScreen.tsx'
import { tidyCode } from '@/lib/tidy-code.ts'

export const metadata: Metadata = { title: 'Space', robots: { index: false } }

export default async function SpacePage({ params }: { params: Promise<{ code: string }> }) {
  const code = tidyCode((await params).code)
  return (
    <Suspense>
      <SpaceScreen key={code} code={code} />
    </Suspense>
  )
}
