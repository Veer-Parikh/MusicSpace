'use client'

import { LIMITS } from '@musicspace/contracts'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ActionForm } from '@/components/ActionForm.tsx'
import { Agreement } from '@/components/Agreement.tsx'
import { Field } from '@/components/Field.tsx'
import { KeyLink } from '@/components/Key.tsx'
import { authApi, safeNext } from './auth-api.ts'

const link = 'underline underline-offset-4'
const passwordLimits = { minLength: LIMITS.passwordMin, maxLength: LIMITS.passwordMax }

export function SignInForm() {
  const router = useRouter()
  const next = useSearchParams().get('next')
  return (
    <ActionForm
      submit="Sign in"
      busy="Signing in"
      onSubmit={async ({ email = '', password = '' }) => {
        await authApi.signIn(email, password)
        router.push(safeNext(next))
      }}
      after={
        <p className="flex flex-wrap gap-x-6 gap-y-2 text-lg">
          <Link className={link} href={next ? `/register?next=${encodeURIComponent(next)}` : '/register'}>
            Create an account
          </Link>
          <Link className={link} href="/reset-password">
            Forgot your password?
          </Link>
        </p>
      }
    >
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
    </ActionForm>
  )
}

export function RegisterForm() {
  const router = useRouter()
  const next = useSearchParams().get('next')
  return (
    <ActionForm
      submit="Agree and create account"
      busy="Creating your account"
      onSubmit={async ({ name = '', email = '', password = '' }) => {
        await authApi.register(name.trim(), email, password)
        router.push(safeNext(next))
      }}
      after={
        <>
          <Agreement action="creating an account" />
          <p className="text-lg">
            Have one already?{' '}
            <Link className={link} href="/login">
              Sign in
            </Link>
          </p>
        </>
      }
    >
      <Field label="Your name" hint="People in your spaces see this." name="name" autoComplete="name" maxLength={LIMITS.personName} pattern=".*\S.*" required />
      <Field label="Email" hint="Only for signing in. Nobody else sees it." name="email" type="email" autoComplete="email" required />
      <Field
        label="Password"
        hint={`At least ${LIMITS.passwordMin} characters.`}
        name="password"
        type="password"
        autoComplete="new-password"
        {...passwordLimits}
        required
      />
    </ActionForm>
  )
}

export function ResetPasswordForm() {
  const params = useSearchParams()
  const token = params.get('token')
  const [done, setDone] = useState<'sent' | 'changed' | null>(null)

  if (done === 'sent') {
    return <p className="text-lg">If that address has an account, a link is on its way. It works for an hour.</p>
  }
  if (done === 'changed') {
    return (
      <>
        <p className="mb-6 text-lg">Your password is changed, and you are signed out everywhere else.</p>
        <KeyLink href="/login" tone="lamp">
          Sign in
        </KeyLink>
      </>
    )
  }
  if (token) {
    return (
      <ActionForm
        submit="Change password"
        busy="Changing it"
        onSubmit={async ({ password = '' }) => {
          await authApi.resetPassword(token, password)
          setDone('changed')
        }}
      >
        <Field
          label="New password"
          hint={`At least ${LIMITS.passwordMin} characters.`}
          name="password"
          type="password"
          autoComplete="new-password"
          {...passwordLimits}
          required
        />
      </ActionForm>
    )
  }
  return (
    <ActionForm
      submit="Send the link"
      busy="Sending"
      onSubmit={async ({ email = '' }) => {
        await authApi.sendReset(email)
        setDone('sent')
      }}
    >
      <p className="text-lg">
        {params.get('error') ? 'That link has expired or was already used. Ask for a new one.' : 'We will email you a link to choose a new one.'}
      </p>
      <Field label="Email" name="email" type="email" autoComplete="email" required />
    </ActionForm>
  )
}
