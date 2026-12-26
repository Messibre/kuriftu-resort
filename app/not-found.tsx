import type { Metadata } from 'next'
import { LinkButton } from '@/components/ui/button'
import { Wordmark } from '@/components/wordmark'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <div className="mb-10">
        <Wordmark />
      </div>
      <h1 className="text-title">This page does not exist</h1>
      <p className="mt-3">The address may be old or typed wrong.</p>
      <div className="mt-6">
        <LinkButton href="/" variant="primary">Go to the start page</LinkButton>
      </div>
    </main>
  )
}
