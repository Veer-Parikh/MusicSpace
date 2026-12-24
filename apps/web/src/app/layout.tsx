import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { badge, label, strip } from './fonts.ts'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'MusicSpace', template: '%s · MusicSpace' },
  description: 'One jukebox for the whole room. Everyone adds songs from their phone, and votes decide what plays next.',
}

export const viewport: Viewport = { themeColor: '#12383a' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${badge.variable} ${strip.variable} ${label.variable}`}>
      <body>{children}</body>
    </html>
  )
}
