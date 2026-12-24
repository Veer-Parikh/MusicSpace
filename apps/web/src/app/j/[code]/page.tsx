import type { Metadata } from 'next'
import { JoinForm } from '@/features/join/JoinForm.tsx'
import { tidyCode } from '@/lib/tidy-code.ts'

export const metadata: Metadata = { title: 'Join a space', robots: { index: false } }

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const code = tidyCode((await params).code)
  return <JoinForm key={code} code={code} />
}
