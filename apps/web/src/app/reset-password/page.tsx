import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Page } from '@/components/Page.tsx'
import { ResetPasswordForm } from '@/features/account/AccountForms.tsx'

export const metadata: Metadata = { title: 'Reset your password' }

export default function AccountPage() {
  return (
    <Page title="Reset your password" width="narrow">
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </Page>
  )
}
