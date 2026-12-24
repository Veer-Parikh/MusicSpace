import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Page } from '@/components/Page.tsx'
import { RegisterForm } from '@/features/account/AccountForms.tsx'

export const metadata: Metadata = { title: 'Create an account' }

export default function AccountPage() {
  return (
    <Page title="Create an account" width="narrow">
      <Suspense>
        <RegisterForm />
      </Suspense>
    </Page>
  )
}
