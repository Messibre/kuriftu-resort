'use client'
import { Button } from '@/components/ui/button'

export default function RootError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-title">This page stopped working</h1>
      <p className="mt-3">Try again. If it keeps happening, tell the owner what you were doing.</p>
      <div className="mt-6">
        <Button variant="primary" onClick={retry}>Try again</Button>
      </div>
    </main>
  )
}
