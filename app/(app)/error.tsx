'use client'
import { Waking } from '@/components/shell/waking'
import { Button } from '@/components/ui/button'

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  if (error instanceof Error && 'digest' in error && error.digest === 'SERVICE_DOWN') return <Waking bare retry={retry} />
  return (
    <div className="max-w-prose">
      <h1 className="text-title">This page stopped working</h1>
      <p className="mt-3">The problem is in the page, not in your data. Changes that were confirmed as saved are safe.</p>
      <div className="mt-6">
        <Button variant="primary" onClick={retry}>Open the page again</Button>
      </div>
    </div>
  )
}
