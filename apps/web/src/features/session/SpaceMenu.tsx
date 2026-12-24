'use client'

import { initialsOf, LIMITS, type Member } from '@musicspace/contracts'
import { useRouter } from 'next/navigation'
import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Field } from '@/components/Field.tsx'
import { Key, KeyLink, QuietButton } from '@/components/Key.tsx'
import { Sheet } from '@/components/Sheet.tsx'
import styles from './SpaceMenu.module.css'
import type { LiveSpace, SpaceSession } from './space-session.ts'

interface SpaceMenuProps {
  live: LiveSpace
  session: SpaceSession
  joinUrl: string
  /** Settings that only make sense in one of the views. */
  children?: ReactNode
}

/** Everything that isn't music: who is here, the link to share, and the host's settings. */
export function SpaceMenu({ live, session, joinUrl, children }: SpaceMenuProps) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [asking, setAsking] = useState<'clear' | Member | null>(null)
  const { space, isHost, viewerId } = live
  const close = () => {
    setIsOpen(false)
    setAsking(null)
  }

  const share = async () => {
    if ('share' in navigator && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title: space.name, url: joinUrl }).catch(() => undefined)
      return
    }
    try {
      await navigator.clipboard.writeText(joinUrl)
      session.say('Link copied.')
    } catch {
      session.say(joinUrl)
    }
  }
  const rename = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = new FormData(event.currentTarget).get('name')
    if (await session.attempt(() => session.api.rename(String(name)))) close()
  }
  const leave = async () => {
    if (await session.attempt(session.api.leave)) router.push('/')
  }

  return (
    <>
      <QuietButton onClick={() => setIsOpen(true)} aria-haspopup="dialog">
        Menu
      </QuietButton>
      <Sheet title={space.name} isOpen={isOpen} onClose={close}>
        {asking === 'clear' && (
          <Question
            text="Clear every song that is waiting, and stop the one that is playing?"
            yes="Clear the queue"
            onYes={async () => {
              if (await session.attempt(session.api.clearQueue)) close()
            }}
            onNo={() => setAsking(null)}
          />
        )}
        {asking !== null && asking !== 'clear' && (
          <Question
            text={`Remove ${asking.name}? Their waiting songs and votes go too, and they can’t come back to this space from that browser.`}
            yes={`Remove ${asking.name}`}
            onYes={async () => {
              if (await session.attempt(() => session.api.removeMember(asking.id))) setAsking(null)
            }}
            onNo={() => setAsking(null)}
          />
        )}
        {asking === null && (
          <>
            <section className={styles.section} aria-label="Invite">
              <h3>Invite people</h3>
              <div className={styles.row}>
                <span className={styles.code}>{space.code}</span>
                <Key tone="lamp" onClick={() => void share()}>
                  Share the link
                </Key>
              </div>
            </section>
            {children}
            <section className={styles.section} aria-label="People">
              <h3>People</h3>
              <ul className={styles.people}>
                {space.members.map((member) => (
                  <li key={member.id}>
                    <span className={styles.lamp} data-lit={member.isConnected} style={{ '--glow': member.colour } as CSSProperties} aria-hidden="true">
                      {initialsOf(member.name)}
                    </span>
                    <span>
                      {member.name}
                      {member.id === viewerId && ' (you)'}
                      {member.isHost && ', host'}
                      {!member.isConnected && ', not here now'}
                    </span>
                    {isHost && !member.isHost && (
                      <QuietButton onClick={() => setAsking(member)} aria-label={`Remove ${member.name}`}>
                        Remove
                      </QuietButton>
                    )}
                  </li>
                ))}
              </ul>
            </section>
            {isHost ? (
              <section className={styles.section} aria-label="Host settings">
                <h3>This space</h3>
                <form onSubmit={(event) => void rename(event)} className="flex flex-col gap-3">
                  <Field label="Name" name="name" defaultValue={space.name} maxLength={LIMITS.spaceName} required autoComplete="off" />
                  <div className={styles.row}>
                    <Key type="submit">Rename</Key>
                    <Key onClick={() => setAsking('clear')}>Clear the queue</Key>
                    <KeyLink href="/spaces">My spaces</KeyLink>
                  </div>
                </form>
              </section>
            ) : (
              <section className={styles.section}>
                <Key onClick={() => void leave()}>Leave this space</Key>
                <p className={`${styles.hint} mt-3`}>Your songs and votes stay in the queue.</p>
              </section>
            )}
          </>
        )}
      </Sheet>
    </>
  )
}

function Question({ text, yes, onYes, onNo }: { text: string; yes: string; onYes(): void; onNo(): void }) {
  return (
    <div>
      <p className="mb-4 text-lg">{text}</p>
      <div className={styles.row}>
        <Key tone="red" onClick={onYes}>
          {yes}
        </Key>
        <Key onClick={onNo}>Go back</Key>
      </div>
    </div>
  )
}
