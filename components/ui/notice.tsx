import { CircleAlert, Info, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Missing } from '@/lib/api/types'
import { cx } from '@/lib/cx'

type Tone = 'info' | 'warn' | 'error'
const ICON = { info: Info, warn: TriangleAlert, error: CircleAlert }
const LOOK = {
  info: 'border-lake bg-aqua text-ink',
  warn: 'border-warn bg-warn-tint text-ink',
  error: 'border-bad bg-bad-tint text-ink',
}
const ICON_LOOK = { info: 'text-lake', warn: 'text-warn', error: 'text-bad' }

/** warn and error are only for real problems. Errors are read out at once. */
export function Notice({ tone = 'info', title, children, action }: { tone?: Tone; title?: string; children?: ReactNode; action?: ReactNode }) {
  const Icon = ICON[tone]
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={cx('flex gap-3 rounded border-l-4 px-4 py-3', LOOK[tone])}>
      <Icon aria-hidden className={cx('mt-0.5 size-5 shrink-0', ICON_LOOK[tone])} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div>{children}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  )
}

/** The "missing" list from the API: what must be set up first, with a link to do it. */
export function SetupNotice({ missing, canFix = true }: { missing: Missing; canFix?: boolean }) {
  if (missing.length === 0) return null
  return (
    <Notice tone="warn" title={missing.length === 1 ? 'One thing is not set up yet' : `${missing.length} things are not set up yet`}>
      <ul className="mt-1 space-y-1">
        {missing.map((item) => (
          <li key={item.key}>
            {item.message}{' '}
            {canFix && (
              <Link prefetch={false} href={item.href} className="link inline-block py-1 font-semibold">
                Set it up<span className="sr-only">: {item.message}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
      {!canFix && <p className="mt-1">Ask the owner to do this in Settings.</p>}
    </Notice>
  )
}
