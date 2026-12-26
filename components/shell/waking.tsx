'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Wordmark } from '@/components/wordmark'

type WakingProps = {
  /** How to try again. Without it the page asks the server for itself once more. */
  retry?: () => void
  /** Go to this address instead, for the page outside the login. */
  goTo?: string
  bare?: boolean
}

/** Shown when the API does not answer. It keeps trying by itself. */
export function Waking({ retry, goTo, bare = false }: WakingProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [tries, setTries] = useState(0)

  const again = () => {
    setTries((count) => count + 1)
    if (goTo) window.location.replace(goTo)
    else startTransition(() => (retry ? retry() : router.refresh()))
  }
  useEffect(() => {
    if (pending) return
    const timer = setTimeout(again, 5000)
    return () => clearTimeout(timer)
    // One new timer after each try.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, tries])

  const body = (
    <>
      <h1 className="text-title">The server is waking up</h1>
      <p role="status" className="mt-3 max-w-prose">
        {tries < 14
          ? 'This can take up to a minute. The page opens by itself when the server is ready.'
          : 'This takes longer than normal. We keep trying. If it does not open in five minutes, tell the owner.'}
      </p>
      <div className="mt-6">
        <Button busy={pending} busyText="Trying…" onClick={again}>
          Try now
        </Button>
      </div>
    </>
  )
  if (bare) return body
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <div className="mb-10">
        <Wordmark />
      </div>
      {body}
    </main>
  )
}
