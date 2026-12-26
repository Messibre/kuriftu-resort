'use client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { api } from '@/lib/api/client'
import { clearLocalData, LOGOUT_CHANNEL } from '@/lib/client-data'
import { count } from '@/lib/format'
import { readOldItems } from '@/lib/old-local-data'

function oldItemCount() {
  try {
    return readOldItems(window.localStorage).length
  } catch {
    return 0
  }
}

export function LogoutButton({ onInk = false, canReview = false }: { onInk?: boolean; canReview?: boolean }) {
  const client = useQueryClient()
  const router = useRouter()
  const [asking, setAsking] = useState(0)
  const logout = useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => {
      client.clear()
      clearLocalData()
      new BroadcastChannel(LOGOUT_CHANNEL).postMessage('out')
      window.location.assign('/login')
    },
  })
  const start = () => {
    const items = oldItemCount()
    if (items > 0) setAsking(items)
    else logout.mutate()
  }
  return (
    <>
      {onInk ? (
        <button type="button" className="min-h-11 font-semibold text-aqua-text underline underline-offset-4 hover:text-white" onClick={start}>
          {logout.isPending ? 'Logging out…' : 'Log out'}
        </button>
      ) : (
        <Button busy={logout.isPending} busyText="Logging out…" onClick={start}>
          Log out
        </Button>
      )}
      {logout.isError && asking === 0 && (
        <p role="alert" className={onInk ? 'text-small text-white' : 'text-small text-bad'}>
          You are still logged in. The server did not answer. Try again.
        </p>
      )}
      <ConfirmDialog
        open={asking > 0}
        onClose={() => setAsking(0)}
        title="Log out and delete old changes?"
        confirmText="Delete them and log out"
        busyText="Logging out…"
        danger
        busy={logout.isPending}
        error={logout.error}
        onConfirm={() => logout.mutate()}
      >
        <p>
          This browser still has {count(asking, 'change')} from the old website that never reached the server. Logging out deletes{' '}
          {asking === 1 ? 'it' : 'them'}.
        </p>
        {canReview ? (
          <div className="mt-3">
            <Button
              variant="quiet"
              onClick={() => {
                setAsking(0)
                router.push('/old-data')
              }}
            >
              Look at them first
            </Button>
          </div>
        ) : (
          <p className="mt-3">A manager can log in on this browser and send them first.</p>
        )}
      </ConfirmDialog>
    </>
  )
}
