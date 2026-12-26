'use client'
import { usePathname } from 'next/navigation'
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { LinkButton } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { count } from '@/lib/format'
import { readOldItems, removeOldChats, type OldItem } from '@/lib/old-local-data'

/** Tells the pages in this tab that old items changed. Other tabs get the browser's own "storage" event. */
export const OLD_DATA_CHANGED = 'gezana-old-data'

const listen = (update: () => void) => {
  window.addEventListener('storage', update)
  window.addEventListener(OLD_DATA_CHANGED, update)
  return () => {
    window.removeEventListener('storage', update)
    window.removeEventListener(OLD_DATA_CHANGED, update)
  }
}
const EMPTY = '[]'
const read = () => {
  try {
    return JSON.stringify(readOldItems(window.localStorage))
  } catch {
    return EMPTY
  }
}
/** The old items in this browser. The list is new only when something really changed. */
export function useOldItems(): OldItem[] {
  const text = useSyncExternalStore(listen, read, () => EMPTY)
  return useMemo(() => JSON.parse(text) as OldItem[], [text])
}

export function OldDataNotice() {
  const items = useOldItems().length
  const pathname = usePathname()
  if (items === 0 || pathname === '/old-data') return null
  return (
    <div className="mb-8">
      <Notice
        tone="warn"
        title={`${count(items, 'change')} from the old website ${items === 1 ? 'was' : 'were'} never saved`}
        action={<LinkButton href="/old-data" size="small">Look at them</LinkButton>}
      >
        The old website kept them only in this browser. Send them to the server or delete them.
      </Notice>
    </div>
  )
}

export function RemoveOldChats() {
  useEffect(() => {
    try {
      removeOldChats(window.localStorage)
      removeOldChats(window.sessionStorage)
    } catch {
      // Storage is blocked, so nothing is stored either.
    }
  }, [])
  return null
}
