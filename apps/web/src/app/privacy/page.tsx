import type { Metadata } from 'next'
import { Page } from '@/components/Page.tsx'
import styles from '@/features/legal/Legal.module.css'
import { Operator } from '@/features/legal/Operator.tsx'

export const metadata: Metadata = { title: 'Privacy' }

export default function PrivacyPage() {
  return (
    <Page title="Privacy" width="text">
      <div className={styles.legal}>
        <p>
          MusicSpace is run by <Operator detail="name" />. We keep what the queue needs to work, and nothing for advertising. There is no tracking or analytics. Last changed
          on 24 December 2026.
        </p>
        <h2>What we keep, and for how long</h2>
        <ul>
          <li>
            <strong>Guests:</strong> the name you type, the spaces you joined, and the songs and votes you added. Deleted when you haven’t been in a space for 30 days.
          </li>
          <li>
            <strong>Hosts:</strong> also your email address and a scrambled form of your password. Kept until you delete your account, which you can do under “Your spaces”.
          </li>
          <li>
            <strong>Sign-ins:</strong> your network address and browser type, to keep accounts safe and slow down password guessing. Deleted when the sign-in ends or expires, after 60 days at most.
          </li>
          <li>
            <strong>Searches:</strong> that you searched, kept for 2 days, to share out the daily limit. The words and results are kept for a day without your name.
          </li>
        </ul>
        <h2>Who sees it</h2>
        <p>
          People in a space see your name, whether you are there, and the songs and votes you added. Nobody else sees a host’s email address. We don’t sell or share any of this.
        </p>
        <h2>YouTube and Google</h2>
        <p>
          MusicSpace uses YouTube’s API Services to find songs, and YouTube’s own player to play them. Your search words are sent to YouTube by our server, without your name or
          address. Song pictures and videos come straight from YouTube to your browser, so Google sees your network address and may store things in your browser when a video plays. The{' '}
          <a href="https://policies.google.com/privacy">Google Privacy Policy</a> covers that. We store song titles and details from YouTube for less than 30 days before refreshing or
          deleting them.
        </p>
        <h2>In your browser</h2>
        <p>One cookie keeps you signed in. Pages can’t read it. We also remember the name you last used and your jukebox setting on your own device.</p>
        <h2>Your choices</h2>
        <p>
          Hosts can delete their account and everything in it at any time. To see, correct or delete anything else, write to <Operator detail="contact" />. You can also complain to the data
          protection authority in <Operator detail="country" /> or where you live.
        </p>
      </div>
    </Page>
  )
}
