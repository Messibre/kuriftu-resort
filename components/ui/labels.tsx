import { Check, Circle, CircleAlert, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'
import { formatDay } from '@/lib/dates'

export type Source = 'actual' | 'forecast' | 'manager'
const SOURCE_NAMES = { actual: 'Actual', forecast: 'Forecast', manager: 'Set by manager' }

/** The same three marks are used in the chart: full dot, open dot, full square. */
export function SourceMark({ source }: { source: Source }) {
  return (
    <svg aria-hidden viewBox="0 0 12 12" className="inline-block size-3 shrink-0">
      {source === 'actual' && <circle cx="6" cy="6" r="5" className="fill-ink" />}
      {source === 'forecast' && <circle cx="6" cy="6" r="4.25" className="fill-sheet stroke-lake" strokeWidth="2" />}
      {source === 'manager' && <rect x="1.5" y="1.5" width="9" height="9" className="fill-lake" />}
    </svg>
  )
}

/** Every number says where it comes from and for which day. */
export function SourceLabel({ source, date, children }: { source: Source; date?: string | null; children?: ReactNode }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 text-small text-ink-soft">
      <SourceMark source={source} />
      <span className="font-semibold text-ink">{SOURCE_NAMES[source]}</span>
      {date && <span>for {formatDay(date)}</span>}
      {children}
    </span>
  )
}

type Status = 'ok' | 'neutral' | 'warn' | 'bad'
const STATUS_ICON = { ok: Check, neutral: Circle, warn: TriangleAlert, bad: CircleAlert }
/** A state in words with a small mark. Use this instead of a coloured pill. */
export function StatusText({ status, children }: { status: Status; children: ReactNode }) {
  const Icon = STATUS_ICON[status]
  return (
    <span className={cx('inline-flex items-center gap-1.5', status === 'warn' && 'font-semibold text-warn', status === 'bad' && 'font-semibold text-bad', status === 'neutral' && 'text-ink-soft')}>
      <Icon aria-hidden className={cx('size-4 shrink-0', status === 'ok' && 'text-lake', status === 'neutral' && 'size-3')} />
      {children}
    </span>
  )
}
