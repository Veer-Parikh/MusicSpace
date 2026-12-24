'use client'

import { LIMITS, type SpaceSummary } from '@musicspace/contracts'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ActionForm } from '@/components/ActionForm.tsx'
import { Agreement } from '@/components/Agreement.tsx'
import { Field } from '@/components/Field.tsx'
import { Key, KeyLink } from '@/components/Key.tsx'
import { Page } from '@/components/Page.tsx'
import { messageOf, RequestError } from '@/lib/request.ts'
import { authApi } from '../account/auth-api.ts'
import { spaceApi } from '../session/space-api.ts'
import { rememberedName, rememberName } from './remembered-name.ts'

type Problem = { kind: 'wrong-code' | 'refused' | 'passing'; text: string }

function explain(error: unknown): Problem {
  const code = error instanceof RequestError ? error.code : ''
  if (code === 'not-found' || code === 'bad-request') return { kind: 'wrong-code', text: '' }
  return { kind: code === 'removed-from-space' ? 'refused' : 'passing', text: messageOf(error) }
}

const TITLES = { 'wrong-code': 'No space has that code', refused: 'You can’t join this space', passing: 'That didn’t work' } as const

/** Where the QR code leads: a name, and you're in. */
export function JoinForm({ code }: { code: string }) {
  const router = useRouter()
  const [space, setSpace] = useState<SpaceSummary | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)

  useEffect(() => {
    let isGone = false
    spaceApi(code)
      .summary()
      .then(
        (summary) => {
          if (isGone) return
          if (summary.isMember) router.replace(`/s/${code}`)
          else setSpace(summary)
        },
        (error: unknown) => {
          if (!isGone) setProblem(explain(error))
        },
      )
    return () => {
      isGone = true
    }
  }, [code, router])

  if (problem) {
    return (
      <Page title={TITLES[problem.kind]} width="narrow">
        <p className="mb-6 text-lg">{problem.kind === 'wrong-code' ? `Check “${code}” against the screen and try again.` : problem.text}</p>
        <div className="flex flex-wrap gap-3">
          {problem.kind === 'passing' && (
            <Key tone="lamp" onClick={() => window.location.reload()}>
              Try again
            </Key>
          )}
          <KeyLink href="/">Enter another code</KeyLink>
        </div>
      </Page>
    )
  }
  if (!space) {
    return (
      <Page width="narrow">
        <p role="status" className="text-lg">
          Finding the space
        </p>
      </Page>
    )
  }
  return (
    <Page title={<span dir="auto">Join {space.name}</span>} width="narrow">
      <ActionForm
        submit="Agree and join"
        busy="Joining"
        onSubmit={async ({ name = '' }) => {
          if (!(await authApi.whoAmI())) await authApi.enterAsGuest()
          await spaceApi(code).join(name)
          rememberName(name)
          router.push(`/s/${code}`)
        }}
        after={
          <>
            <Agreement action="joining" />
            <p className="text-lg">
              Is this your space?{' '}
              <Link className="underline underline-offset-4" href={`/login?next=${encodeURIComponent(`/j/${code}`)}`}>
                Sign in
              </Link>
            </p>
          </>
        }
      >
        <Field
          label="Your name"
          hint="Shown next to the songs you add."
          name="name"
          defaultValue={rememberedName()}
          maxLength={LIMITS.personName}
          pattern=".*\S.*"
          autoComplete="given-name"
          enterKeyHint="go"
          required
        />
      </ActionForm>
    </Page>
  )
}
