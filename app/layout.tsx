import '@fontsource-variable/noto-sans/wght.css'
import '@fontsource-variable/noto-sans-ethiopic/wght.css'
import './globals.css'
import type { Metadata, Viewport } from 'next'
import { connection } from 'next/server'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: { default: 'Gezana Solution', template: '%s · Gezana Solution' },
  description: 'Work tool for resort staff. Login needed.',
  robots: { index: false, follow: false, noarchive: true },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#1f2b3a' }

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page is made per request, so its scripts carry the one-time number from proxy.ts.
  await connection()
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
