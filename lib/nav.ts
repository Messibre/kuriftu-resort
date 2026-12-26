import type { Role } from './api/types'

const LEADS: Role[] = ['owner', 'manager']
const ALL: Role[] = ['owner', 'manager', 'staff']
const OWNER: Role[] = ['owner']

export type NavItem = { href: string; label: string; roles: Role[] }
export const NAV: { heading: string | null; items: NavItem[] }[] = [
  { heading: null, items: [{ href: '/', label: 'Today', roles: LEADS }, { href: '/my-shifts', label: 'My shifts', roles: ALL }] },
  {
    heading: 'Plan',
    items: [
      { href: '/forecast', label: 'Forecast and prices', roles: LEADS },
      { href: '/schedule', label: 'Schedule', roles: LEADS },
      { href: '/staff', label: 'Staff', roles: LEADS },
      { href: '/promotions', label: 'Promotions', roles: LEADS },
    ],
  },
  {
    heading: 'Results',
    items: [
      { href: '/revenue', label: 'Revenue', roles: LEADS },
      { href: '/feedback', label: 'Feedback', roles: LEADS },
      { href: '/audit-log', label: 'Audit log', roles: LEADS },
    ],
  },
  {
    heading: 'Help',
    items: [
      { href: '/notifications', label: 'Notifications', roles: ALL },
      { href: '/assistant', label: 'Assistant', roles: LEADS },
      { href: '/help', label: 'How to use this', roles: ALL },
    ],
  },
  {
    heading: 'Set up',
    items: [
      { href: '/settings', label: 'Settings', roles: OWNER },
      { href: '/settings/people', label: 'People and access', roles: OWNER },
    ],
  },
]

/** The menu for one person. Leaders see My shifts only when they work shifts themselves. */
export function navFor(role: Role, staffId: number | null) {
  return NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(role) && !(item.href === '/my-shifts' && role !== 'staff' && staffId === null)),
  })).filter((group) => group.items.length > 0)
}

/** Settings has a page below it, so only the longest match counts as the current page. */
export function currentHref(pathname: string): string | undefined {
  return NAV.flatMap((group) => group.items.map((item) => item.href))
    .filter((href) => pathname === href || (href !== '/' && pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0]
}

/** Who may open an address. Unknown addresses are for everybody, because they only show "not found". */
export function mayOpen(role: Role, pathname: string): boolean {
  if (pathname === '/old-data' || pathname.startsWith('/old-data/')) return LEADS.includes(role)
  const href = currentHref(pathname)
  const item = NAV.flatMap((group) => group.items).find((entry) => entry.href === href)
  return item ? item.roles.includes(role) : true
}
