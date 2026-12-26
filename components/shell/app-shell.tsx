'use client'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Bell, Menu, Sun, TrendingUp, UserRound } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { OfflineBanner } from '@/components/ui/states'
import { Wordmark } from '@/components/wordmark'
import { api } from '@/lib/api/client'
import { useNotifications } from '@/lib/api/notifications'
import type { Me } from '@/lib/api/types'
import { LOGOUT_CHANNEL } from '@/lib/client-data'
import { cx } from '@/lib/cx'
import { formatDay, formatEthiopian } from '@/lib/dates'
import { ROLE_NAMES } from '@/lib/format'
import { currentHref, navFor } from '@/lib/nav'
import { LogoutButton } from './logout'
import { OldDataNotice, RemoveOldChats } from './old-data-notice'

/** Keeps "today" right after midnight, and starts again when another person logged in in another tab. */
function useCurrentPerson(first: Me): Me {
  const { data = first } = useQuery({
    queryKey: ['me', '/me', {}],
    queryFn: ({ signal }) => api.get<Me>('/me', {}, signal),
    initialData: first,
    staleTime: 60_000,
    refetchInterval: 15 * 60_000,
  })
  const changed = data.user_id !== first.user_id || data.role !== first.role
  useEffect(() => {
    if (changed) window.location.assign('/')
  }, [changed])
  // After midnight the pages get the new day from the server. Typed text stays.
  const router = useRouter()
  useEffect(() => {
    if (data.today !== first.today) router.refresh()
  }, [data.today, first.today, router])
  useEffect(() => {
    const channel = new BroadcastChannel(LOGOUT_CHANNEL)
    channel.onmessage = () => window.location.assign('/login')
    // The Back button may show an old copy of the page after logging out.
    const onShow = (event: PageTransitionEvent) => event.persisted && window.location.reload()
    window.addEventListener('pageshow', onShow)
    return () => {
      channel.close()
      window.removeEventListener('pageshow', onShow)
    }
  }, [])
  return data
}

type NavProps = { me: Me; unread: number; onInk?: boolean; onPick?: () => void }
function NavList({ me, unread, onInk = false, onPick }: NavProps) {
  const current = currentHref(usePathname())
  return navFor(me.role, me.staff_id).map((group) => (
    <div key={group.heading ?? 'first'} className="mt-4 first:mt-0">
      {group.heading && <p className={cx('mb-1 px-3 text-label', onInk ? 'text-aqua-text' : 'text-ink-soft')}>{group.heading}</p>}
      <ul>
        {group.items.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              aria-current={href === current ? 'page' : undefined}
              onClick={onPick}
              className={cx(
                'flex min-h-11 items-center justify-between gap-2 rounded px-3 lg:min-h-8',
                onInk ? 'hover:bg-white/10 aria-[current=page]:bg-white/15 aria-[current=page]:font-semibold' : 'hover:bg-sand aria-[current=page]:bg-aqua aria-[current=page]:font-semibold',
              )}
            >
              {label}
              {href === '/notifications' && unread > 0 && (
                <span className="figures text-small font-semibold">
                  {unread}
                  <span className="sr-only"> unread</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  ))
}

const LEAD_TABS = [
  { href: '/', label: 'Today', icon: Sun },
  { href: '/forecast', label: 'Forecast', icon: TrendingUp },
  { href: '/schedule', label: 'Schedule', icon: CalendarDays },
]
const STAFF_TABS = [
  { href: '/my-shifts', label: 'My shifts', icon: CalendarDays },
  { href: '/notifications', label: 'Notifications', icon: Bell },
]

export function AppShell({ me: first, children }: { me: Me; children: ReactNode }) {
  const me = useCurrentPerson(first)
  const [menuOpen, setMenuOpen] = useState(false)
  const current = currentHref(usePathname())
  const unread = useNotifications().data?.unread ?? 0
  const isLead = me.role !== 'staff'
  const name = me.full_name || me.email
  const tabs = isLead ? LEAD_TABS : STAFF_TABS
  const tabLook = 'flex min-h-14 w-full flex-col items-center justify-center gap-0.5 border-t-3 border-transparent text-label font-semibold'

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#content" className="sr-only z-50 bg-sheet p-3 font-semibold text-lake underline focus:not-sr-only focus:fixed focus:left-2 focus:top-2">
        Skip to the page
      </a>
      <RemoveOldChats />

      <header className="on-ink no-print hidden bg-ink text-white lg:block">
        <div className="sticky top-0 flex h-dvh flex-col">
          <div className="px-6 pb-5 pt-6">
            <Wordmark onInk />
            <p className="mt-4 text-small">{formatDay(me.today)}</p>
            <p className="text-small text-aqua-text">{formatEthiopian(me.today)}</p>
          </div>
          <nav aria-label="Main menu" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 text-small">
            <NavList me={me} unread={unread} onInk />
          </nav>
          <div className="border-t border-white/20 px-6 py-3 text-small">
            <p className="font-semibold">{name}</p>
            <p className="text-aqua-text">{ROLE_NAMES[me.role]}</p>
            <LogoutButton onInk canReview={isLead} />
          </div>
        </div>
      </header>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="on-ink no-print flex min-h-14 items-center justify-between gap-3 bg-ink px-4 text-white md:px-8 lg:hidden">
          <Wordmark onInk />
          <p className="text-right text-label leading-tight">
            {formatDay(me.today, 'day')}
            <span className="block text-aqua-text">{formatEthiopian(me.today)}</span>
          </p>
        </header>
        <OfflineBanner />
        <main id="content" tabIndex={-1} className="w-full max-w-6xl flex-1 px-4 pb-28 pt-6 outline-none md:px-8 lg:px-10 lg:pb-16 lg:pt-8">
          {isLead && <OldDataNotice />}
          {children}
        </main>
      </div>

      <nav aria-label="Main pages" className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-sheet pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto flex max-w-xl">
          {tabs.map(({ href, label, icon: Icon }) => (
            <li key={href} className="flex-1">
              <Link href={href} prefetch={false} aria-current={href === current ? 'page' : undefined} className={cx(tabLook, 'aria-[current=page]:border-lake aria-[current=page]:text-lake')}>
                <Icon aria-hidden className="size-5" />
                <span>
                  {label}
                  {href === '/notifications' && unread > 0 && ` (${unread})`}
                </span>
              </Link>
            </li>
          ))}
          <li className="flex-1">
            <button type="button" aria-haspopup="dialog" className={tabLook} onClick={() => setMenuOpen(true)}>
              <Menu aria-hidden className="size-5" />
              <span>
                Menu
                {isLead && unread > 0 && ` (${unread})`}
              </span>
            </button>
          </li>
        </ul>
      </nav>

      <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" place="side">
        <nav aria-label="All pages">
          <NavList me={me} unread={unread} onPick={() => setMenuOpen(false)} />
        </nav>
        <div className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-4">
          <p className="flex min-w-0 items-center gap-2">
            <UserRound aria-hidden className="size-5 shrink-0" />
            <span className="min-w-0">
              <span className="block font-semibold">{name}</span>
              <span className="block text-small text-ink-soft">{ROLE_NAMES[me.role]}</span>
            </span>
          </p>
          <LogoutButton canReview={isLead} />
        </div>
      </Dialog>
    </div>
  )
}
