import { Suspense } from 'react'
import { DemoStage } from '@/features/demo/DemoStage.tsx'

export const metadata = { title: 'Demo stage' }

export default function Page() {
  return (
    <Suspense>
      <DemoStage />
    </Suspense>
  )
}
