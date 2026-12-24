'use client'

import { LIMITS } from '@musicspace/contracts'
import Link from 'next/link'
import { KeyLink } from '@/components/Key.tsx'
import { SmallPrint } from '@/components/Page.tsx'
import { VISITOR_ID } from '../demo/demo-space.ts'
import { useDemoSpace } from '../demo/use-demo-space.ts'
import { CodeBox } from '../join/CodeBox.tsx'
import { LevelPicker } from '../stage/LevelPicker.tsx'
import { useLevelChoice } from '../stage/level-choice.ts'
import { Stage } from '../stage/Stage.tsx'
import styles from './Landing.module.css'

/** The front page is a working jukebox. Everything on it runs in the browser. */
export function Landing() {
  const [level, setLevel] = useLevelChoice()
  const demo = useDemoSpace({ name: 'MusicSpace', guests: true })
  return (
    <>
      <Stage
        state={demo}
        viewerId={VISITOR_ID}
        actions={demo}
        host={demo}
        level={level}
        screen={<Pitch />}
        toolbar={
          <>
            <span className={styles.demo}>
              Demo<span className={styles.long}> with made-up songs</span>
            </span>
            <Link href="/login" className={styles.signIn}>
              Sign in
            </Link>
          </>
        }
      />
      <div className={styles.below}>
        <InstructionCard />
        <LevelPicker value={level} onChange={setLevel} />
        <SmallPrint />
      </div>
    </>
  )
}

function Pitch() {
  return (
    <div className={styles.pitch} data-grows>
      <h2>A jukebox the whole room can work</h2>
      <p>Put it on the biggest screen you have. People scan a code, add songs from their phones, and vote for what plays next.</p>
      <div className={styles.ways}>
        <KeyLink href="/spaces" tone="lamp">
          Start a space
        </KeyLink>
        <CodeBox />
      </div>
    </div>
  )
}

function InstructionCard() {
  return (
    <section className={styles.card} aria-labelledby="how-to-play">
      <h2 id="how-to-play">To play</h2>
      <div className={styles.columns}>
        <ol className={styles.steps}>
          <li>
            <h3>Open a space on the big screen</h3>
            <p>A laptop on the TV is enough. Press “Play music here”, and the videos play from YouTube.</p>
          </li>
          <li>
            <h3>People scan the code</h3>
            <p>They type a name and they are in. There is no app to install and no account to make.</p>
          </li>
          <li>
            <h3>Votes move the records</h3>
            <p>The song with the most votes plays next. The arm fetches its record when the current one ends.</p>
          </li>
          <li>
            <h3>Friends elsewhere can listen along</h3>
            <p>Someone who couldn’t make it can play the same song, at the same moment, on their own device.</p>
          </li>
        </ol>
        <div className={styles.rules}>
          <h3>House rules</h3>
          <ul>
            <li>One vote each per song. Tap again to take it back.</li>
            <li>Guests can have {LIMITS.guestWaitingSongs} songs waiting at a time.</li>
            <li>Guests’ songs can be up to {LIMITS.guestSongSeconds / 60} minutes long.</li>
            <li>Only the host can skip, pause or remove other people’s songs.</li>
            <li>Up to {LIMITS.connectedPeople} people at once.</li>
          </ul>
        </div>
      </div>
    </section>
  )
}
