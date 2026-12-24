import { KeyLink } from '@/components/Key.tsx'
import { Page } from '@/components/Page.tsx'

export default function NotFound() {
  return (
    <Page title="There is nothing at this address" width="narrow">
      <p className="mb-6 text-lg">If you have a six-character code, enter it on the front page.</p>
      <KeyLink href="/">Go to the front page</KeyLink>
    </Page>
  )
}
