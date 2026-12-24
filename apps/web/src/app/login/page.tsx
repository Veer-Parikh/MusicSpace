import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Page } from '@/components/Page.tsx'
import { SignInForm } from '@/features/account/AccountForms.tsx'

export const metadata: Metadata = { title: 'Sign in' }

export default function AccountPage() {
  return (
    <Page title="Sign in" width="narrow">
      <Suspense>
        <SignInForm />
      </Suspense>
    </Page>
  )
}
