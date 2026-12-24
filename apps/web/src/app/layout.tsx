import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { WEB_URL } from '@/lib/env.ts'
import { badge, label, strip } from './fonts.ts'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(WEB_URL),
  title: { default: 'MusicSpace', template: '%s · MusicSpace' },
  description: 'One jukebox for the whole room. Everyone adds songs from their phone, and votes decide what plays next.',
  openGraph: { siteName: 'MusicSpace', type: 'website' },
  twitter: { card: 'summary_large_image' },
}

export const viewport: Viewport = { themeColor: '#12383a' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${badge.variable} ${strip.variable} ${label.variable}`}>
      <body>{children}</body>
    </html>
  )
}
