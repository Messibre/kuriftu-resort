'use client'
import type { UseQueryResult } from '@tanstack/react-query'
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { errorMessage } from '@/lib/api/client'
import { cx } from '@/lib/cx'
import { formatTimestamp } from '@/lib/dates'
import { Button } from './button'
import { Notice } from './notice'

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="max-w-prose border-t border-line py-6">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 text-ink-soft">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry, retrying }: { error: unknown; onRetry?: () => void; retrying?: boolean }) {
  return (
    <Notice
      tone="error"
      title="This could not be loaded"
      action={onRetry && <Button size="small" busy={retrying} busyText="Trying…" onClick={onRetry}>Try again</Button>}
    >
      {errorMessage(error)}
    </Notice>
  )
}

/** Quiet grey lines while something loads. */
export function Skeleton({ lines = 4, label = 'Loading' }: { lines?: number; label?: string }) {
  const widths = ['w-2/3', 'w-full', 'w-5/6', 'w-11/12', 'w-3/4']
  return (
    <div role="status" className="space-y-4 py-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, index) => (
        <div key={index} className={cx('h-5 animate-pulse rounded bg-sand', widths[index % widths.length])} />
      ))}
    </div>
  )
}

/** Says why it takes long, after 5 seconds. The hosting service lets the API sleep. */
export function SlowNotice({ after = 5000 }: { after?: number }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), after)
    return () => clearTimeout(timer)
  }, [after])
  return (
    <div role="status">{slow && <Notice>The server is waking up. This can take up to a minute.</Notice>}</div>
  )
}

const listen = (update: () => void) => {
  window.addEventListener('online', update)
  window.addEventListener('offline', update)
  return () => {
    window.removeEventListener('online', update)
    window.removeEventListener('offline', update)
  }
}
export const useOnline = () => useSyncExternalStore(listen, () => navigator.onLine, () => true)

export function OfflineBanner() {
  const online = useOnline()
  return (
    <div role="status">
      {!online && (
        <p className="bg-warn-tint px-4 py-2 text-center font-semibold text-warn">
          You are offline. You see the last data we have. Changes cannot be saved.
        </p>
      )}
    </div>
  )
}

type QueryViewProps<T> = {
  /** A normal request, or one that loads page after page. */
  query: Pick<UseQueryResult<T>, 'data' | 'error' | 'isError' | 'isFetching' | 'isPlaceholderData' | 'dataUpdatedAt'> & { refetch: () => unknown }
  children: (data: T) => ReactNode
  loading?: ReactNode
}

/**
 * Shows the right thing for every state of one request: loading, slow, failed, old data after a failed
 * refresh, or the data. Use it around each part of a page that has its own request.
 */
export function QueryView<T>({ query, children, loading }: QueryViewProps<T>) {
  const retry = () => void query.refetch()
  if (query.data === undefined) {
    if (query.isError) return <ErrorState error={query.error} onRetry={retry} retrying={query.isFetching} />
    return (
      <div className="space-y-4">
        <SlowNotice />
        {loading ?? <Skeleton />}
      </div>
    )
  }
  return (
    <>
      {query.isError && (
        <div className="mb-4">
          <Notice tone="warn" action={<Button size="small" busy={query.isFetching} busyText="Trying…" onClick={retry}>Try again</Button>}>
            {errorMessage(query.error)} You see the data from {formatTimestamp(new Date(query.dataUpdatedAt).toISOString())}.
          </Notice>
        </div>
      )}
      <div aria-busy={query.isPlaceholderData || undefined} className={cx(query.isPlaceholderData && 'opacity-60')}>
        {children(query.data)}
      </div>
    </>
  )
}
