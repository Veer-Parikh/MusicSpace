import { Suspense } from 'react'
import { PrototypeStage } from '@/features/demo/PrototypeStage.tsx'

export const metadata = { title: 'Stage prototype', robots: { index: false } }

export default function Page() {
  return (
    <Suspense>
      <PrototypeStage />
    </Suspense>
  )
}
