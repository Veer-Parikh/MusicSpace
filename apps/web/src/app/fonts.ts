import { Barlow_Semi_Condensed, Courier_Prime, Yellowtail } from 'next/font/google'

/** Script lettering, like the chrome badge on a cabinet. Names and headings only. */
export const badge = Yellowtail({ weight: '400', subsets: ['latin'], variable: '--font-badge' })
/** Typed title strips. */
export const strip = Courier_Prime({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-strip' })
/** Everything you press or read quickly. */
export const label = Barlow_Semi_Condensed({ weight: ['400', '500', '600'], subsets: ['latin'], variable: '--font-label' })
