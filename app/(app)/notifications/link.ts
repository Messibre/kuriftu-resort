import type { Role } from '@/lib/api/types'
import { currentHref, mayOpen } from '@/lib/nav'

const OLD_PAGES: Record<string, string> = { '/prediction-pricing': '/forecast', '/scheduling': '/schedule' }

/** The page a notification is about, or null when it is not a page this person can open. */
export function notificationLink(url: string | null, role: Role): string | null {
  if (!url || !url.startsWith('/') || url.startsWith('//') || url.includes('\\')) return null
  const [path = '', query] = url.split('?')
  const page = OLD_PAGES[path] ?? path
  if (!currentHref(page) || (page !== '/' && currentHref(page) === '/') || !mayOpen(role, page)) return null
  return query ? `${page}?${query}` : page
}
