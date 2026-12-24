import type { Metadata } from 'next'
import { Page } from '@/components/Page.tsx'
import { OwnSpaces } from '@/features/account/OwnSpaces.tsx'

export const metadata: Metadata = { title: 'Your spaces', robots: { index: false } }

export default function SpacesPage() {
  return (
    <Page title="Your spaces">
      <OwnSpaces />
    </Page>
  )
}
