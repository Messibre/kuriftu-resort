'use client'
import { usePathname, useSearchParams } from 'next/navigation'
import { useCallback } from 'react'

/**
 * What a page shows, kept in the address, so links and the Back button work.
 * null removes a value. The page is not loaded again.
 */
export function useAddress() {
  const pathname = usePathname()
  const params = useSearchParams()
  const set = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(window.location.search)
      for (const [key, value] of Object.entries(changes)) {
        if (value === null) next.delete(key)
        else next.set(key, value)
      }
      window.history.pushState(null, '', next.size ? `${pathname}?${next}` : pathname)
    },
    [pathname],
  )
  return { params, set }
}
