import Link from 'next/link'

const link = 'underline underline-offset-4'

/** YouTube requires people to agree to its terms before they use its player here. */
export function Agreement({ action }: { action: string }) {
  return (
    <p className="text-base text-steel">
      By {action} you agree to our{' '}
      <Link href="/terms" className={link}>
        terms
      </Link>{' '}
      and the{' '}
      <a href="https://www.youtube.com/t/terms" className={link}>
        YouTube Terms of Service
      </a>
      . Our{' '}
      <Link href="/privacy" className={link}>
        privacy page
      </Link>{' '}
      says what we keep.
    </p>
  )
}
