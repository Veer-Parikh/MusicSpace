'use client'

import { LIMITS, type SpaceSummary } from '@musicspace/contracts'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ActionForm } from '@/components/ActionForm.tsx'
import { Agreement } from '@/components/Agreement.tsx'
import { Field } from '@/components/Field.tsx'
import { KeyLink } from '@/components/Key.tsx'
import { Page } from '@/components/Page.tsx'
import { messageOf, RequestError } from '@/lib/request.ts'
import { authApi } from '../account/auth-api.ts'
import { spaceApi } from '../session/space-api.ts'
import { rememberedName, rememberName } from './remembered-name.ts'

/** Where the QR code leads: a name, and you're in. */
export function JoinForm({ code }: { code: string }) {
  const router = useRouter()
  const [space, setSpace] = useState<SpaceSummary | null>(null)
  const [problem, setProblem] = useState<{ isWrongCode: boolean; text: string } | null>(null)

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
          const isWrongCode = error instanceof RequestError && (error.code === 'not-found' || error.code === 'bad-request')
          if (!isGone) setProblem({ isWrongCode, text: messageOf(error) })
        },
      )
    return () => {
      isGone = true
    }
  }, [code, router])

  if (problem) {
    return (
      <Page title={problem.isWrongCode ? 'No space has that code' : 'You can’t join this space'} width="narrow">
        <p className="mb-6 text-lg">{problem.isWrongCode ? `Check “${code}” against the screen and try again.` : problem.text}</p>
        <KeyLink href="/">Enter another code</KeyLink>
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
        after={<Agreement action="joining" />}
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
