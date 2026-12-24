import type { Metadata } from 'next'
import { LIMITS } from '@musicspace/contracts'
import { Page } from '@/components/Page.tsx'
import styles from '@/features/legal/Legal.module.css'
import { Operator } from '@/features/legal/Operator.tsx'

export const metadata: Metadata = { title: 'Terms' }

export default function TermsPage() {
  return (
    <Page title="Terms" width="text">
      <div className={styles.legal}>
        <p>
          MusicSpace is a shared music queue run by <Operator detail="name" />. By joining a space or creating an account you agree to these terms. Last changed on 24
          December 2026.
        </p>
        <h2>YouTube</h2>
        <p>
          Songs are found and played through YouTube’s API Services. By using MusicSpace you also agree to the{' '}
          <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>. We don’t host, copy or download any music or video. What can be played, and any adverts, are
          up to YouTube and the people who uploaded the videos.
        </p>
        <h2>Using a space</h2>
        <ul>
          <li>The host decides who stays and can remove people and songs.</li>
          <li>Anyone who has a space’s code can join it, so share it only with people you want there.</li>
          <li>Don’t use names or songs to harass anyone, and don’t try to break or overload the service.</li>
          <li>Accounts are for people aged 13 or over, or older where your country’s law says so.</li>
        </ul>
        <h2>Playing music in public</h2>
        <p>Spaces are meant for private get-togethers. Playing music in a shop, bar or at a public event usually needs a licence, and YouTube’s terms limit public showings. Getting permission is up to you.</p>
        <h2>What we promise</h2>
        <p>
          MusicSpace is offered as it is, free of charge, with no guarantee that it will always work or that a given song will play. We may change or close it, and we may close accounts that break these terms. Nothing here takes away
          rights the law gives you.
        </p>
        <h2>Limits</h2>
        <p>
          A space holds {LIMITS.connectedPeople} people at once and {LIMITS.waitingSongs} waiting songs. YouTube limits how many searches the whole site can make in a day, so searches are shared out.
        </p>
        <h2>Contact</h2>
        <p>
          Write to <Operator detail="contact" />. These terms follow the law of <Operator detail="country" />.
        </p>
      </div>
    </Page>
  )
}
