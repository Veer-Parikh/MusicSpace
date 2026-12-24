'use client'

import { LIMITS, type OwnSpace } from '@musicspace/contracts'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ActionForm } from '@/components/ActionForm.tsx'
import { Field } from '@/components/Field.tsx'
import { KeyLink, QuietButton } from '@/components/Key.tsx'
import { Sheet } from '@/components/Sheet.tsx'
import { messageOf } from '@/lib/request.ts'
import { createSpace, listOwnSpaces, spaceApi } from '../session/space-api.ts'
import { authApi, type SignedIn } from './auth-api.ts'
import styles from './OwnSpaces.module.css'

const lastUsed = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
const songs = (count: number): string => (count === 0 ? 'No songs waiting' : count === 1 ? '1 song waiting' : `${count} songs waiting`)

/** A host's spaces: start one, open one, tidy up. */
export function OwnSpaces() {
  const router = useRouter()
  const [who, setWho] = useState<SignedIn | null>(null)
  const [spaces, setSpaces] = useState<OwnSpace[] | null>(null)
  const [problem, setProblem] = useState('')
  const [deleting, setDeleting] = useState<OwnSpace | 'account' | null>(null)

  useEffect(() => {
    let isGone = false
    const load = async () => {
      try {
        const person = await authApi.whoAmI()
        if (isGone) return
        if (!person || person.isGuest) {
          router.replace('/login?next=/spaces')
          return
        }
        const own = await listOwnSpaces()
        if (isGone) return
        setWho(person)
        setSpaces(own)
      } catch (error) {
        if (!isGone) setProblem(messageOf(error))
      }
    }
    void load()
    return () => {
      isGone = true
    }
  }, [router])

  if (problem) return <p role="alert" className="text-lg">{problem}</p>
  if (!who || !spaces) return <p role="status" className="text-lg">Loading your spaces</p>

  return (
    <>
      <ActionForm
        className="mb-10 max-w-[460px]"
        submit="Start a space"
        busy="Starting it"
        onSubmit={async ({ name = '' }) => {
          const { code } = await createSpace(name)
          router.push(`/s/${code}`)
        }}
      >
        <Field label="Name a new space" name="name" maxLength={LIMITS.spaceName} pattern=".*\S.*" placeholder="Friday at ours" autoComplete="off" required />
      </ActionForm>

      {spaces.length === 0 ? (
        <p className="text-lg text-steel">Your spaces will be listed here.</p>
      ) : (
        <ul className={styles.spaces} aria-label="Your spaces">
          {spaces.map((space) => (
            <li key={space.code} className={styles.space}>
              <div className={styles.about}>
                <h2 dir="auto">{space.name}</h2>
                <p>
                  {space.code} · {songs(space.waitingSongs)} · Last used {lastUsed.format(space.lastActiveAt)}
                </p>
              </div>
              <div className={styles.actions}>
                <KeyLink href={`/s/${space.code}`} tone="lamp" aria-label={`Open ${space.name}`}>
                  Open
                </KeyLink>
                <QuietButton className={styles.delete} onClick={() => setDeleting(space)} aria-label={`Delete ${space.name}`}>
                  Delete
                </QuietButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-12 flex flex-wrap items-center gap-x-8 text-lg">
        <p className="text-steel">
          Signed in as {who.name}, {who.email}
        </p>
        <QuietButton
          onClick={() => {
            authApi.signOut().then(
              () => router.push('/'),
              (error: unknown) => setProblem(messageOf(error)),
            )
          }}
        >
          Sign out
        </QuietButton>
        <QuietButton onClick={() => setDeleting('account')}>Delete my account</QuietButton>
      </div>

      <Sheet title={deleting === 'account' ? 'Delete your account' : `Delete ${deleting?.name ?? ''}`} isOpen={deleting !== null} onClose={() => setDeleting(null)}>
        {deleting === 'account' ? (
          <ActionForm
            submit="Delete everything"
            busy="Deleting"
            onSubmit={async ({ password = '' }) => {
              await authApi.deleteAccount(password)
              router.push('/')
            }}
          >
            <p className="text-lg">This deletes your account and all your spaces, with their queues. It can’t be undone.</p>
            <Field label="Your password" name="password" type="password" autoComplete="current-password" required />
          </ActionForm>
        ) : (
          deleting && (
            <ActionForm
              submit="Delete this space"
              busy="Deleting"
              onSubmit={async () => {
                await spaceApi(deleting.code).delete()
                setSpaces(spaces.filter((space) => space.code !== deleting.code))
                setDeleting(null)
              }}
            >
              <p className="text-lg">The queue goes with it, and its code stops working. It can’t be undone.</p>
            </ActionForm>
          )
        )}
      </Sheet>
    </>
  )
}
