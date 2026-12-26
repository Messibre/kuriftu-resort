'use client'
import { useId, useState } from 'react'
import { lastDays, PeriodFilter } from '@/components/period-filter'
import { Button } from '@/components/ui/button'
import { Field, Select } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { PageHeader } from '@/components/ui/page'
import { EmptyState, QueryView } from '@/components/ui/states'
import { useAuditLog, useAuditPages } from '@/lib/api/audit'
import { errorMessage } from '@/lib/api/client'
import { useStaff } from '@/lib/api/staff'
import type { AuditEntry } from '@/lib/api/types'
import { useUsers } from '@/lib/api/users'
import { actorName, auditDetails, auditSentence, auditValue, fieldName, type AuditDetail } from '@/lib/audit-text'
import { formatDay, formatTimestamp, resortToday } from '@/lib/dates'
import { count, ROLE_NAMES } from '@/lib/format'

/** The start of the action name in the log. The dot keeps "staff" apart from "staff_schedule". */
const KINDS = [
  { value: 'daily_occupancy.', label: 'Real rooms' },
  { value: 'forecast_overrides.', label: 'Expected rooms' },
  { value: 'pricing_approvals.', label: 'Approved prices' },
  { value: 'pricing_rules.', label: 'Price rules' },
  { value: 'events.', label: 'Events' },
  { value: 'schedule.', label: 'Schedules made or published' },
  { value: 'staff_schedule.', label: 'Single shifts' },
  { value: 'staff_overrides.', label: 'Team sizes' },
  { value: 'staff.', label: 'Staff list' },
  { value: 'promotions.', label: 'Promotions' },
  { value: 'feedback.', label: 'Feedback' },
  { value: 'resort_settings.', label: 'Settings' },
  { value: 'staffing_rules.', label: 'Team rules' },
  { value: 'app_users.', label: 'Accounts' },
  { value: 'user.', label: 'Password links' },
  { value: 'model.', label: 'Forecast model' },
  { value: 'export.', label: 'Downloads' },
  { value: 'backup.', label: 'Backups' },
]

export function AuditView({ today, isOwner }: { today: string; isOwner: boolean }) {
  const [range, setRange] = useState(() => lastDays(today, '30'))
  const [actor, setActor] = useState('')
  const [action, setAction] = useState('')
  const query = useAuditPages({ ...range, actor, action })
  const people = usePeople(isOwner)
  return (
    <>
      <PageHeader title="Audit log" intro="Who changed what, and when. Nobody can change or delete this list here." />
      <PeriodFilter today={today} start="30" range={range} onChange={setRange}>
        <Field label="Person">
          <Select value={actor} onChange={setActor} placeholder="Everyone" options={people.map((value) => ({ value, label: actorName(value) }))} />
        </Field>
        <Field label="What">
          <Select value={action} onChange={setAction} placeholder="Everything" options={KINDS} />
        </Field>
      </PeriodFilter>
      <QueryView query={query.isFetchNextPageError ? { ...query, isError: false } : query}>
        {({ total, entries }) =>
          entries.length === 0 ? (
            <EmptyState
              title="Nothing found"
              action={(actor || action) && <Button onClick={() => { setActor(''); setAction('') }}>Show everyone and everything</Button>}
            >
              Nothing was changed on these dates{actor || action ? ' by this person or of this kind' : ''}.
            </EmptyState>
          ) : (
            <div className="max-w-3xl">
              <p role="status" className="mb-4 text-small text-ink-soft">Showing {entries.length} of {count(total, 'change')}</p>
              <Days entries={entries} />
              <div className="mt-6 space-y-3">
                {query.isFetchNextPageError && <Notice tone="error" title="No more could be loaded">{errorMessage(query.error)}</Notice>}
                {query.hasNextPage && <Button busy={query.isFetchingNextPage} busyText="Loading…" onClick={() => void query.fetchNextPage()}>Load more</Button>}
              </div>
            </div>
          )
        }
      </QueryView>
    </>
  )
}

/** The API has no list of names for managers, so it is made from the newest changes, and for the owner also from the accounts. */
function usePeople(isOwner: boolean): string[] {
  const recent = useAuditLog({ limit: 200 }).data?.entries ?? []
  const accounts = useUsers({ enabled: isOwner }).data?.users ?? []
  return [...new Set([...accounts.map((user) => user.email), ...recent.map((entry) => entry.actor)])].filter((name) => name !== 'Unknown').sort()
}

function Days({ entries }: { entries: AuditEntry[] }) {
  const staff = useStaff(true).data?.staff ?? []
  const nameOf = new Map(staff.map((person) => [person.staff_id, person.name]))
  const days = Map.groupBy(entries, (entry) => resortToday(new Date(entry.at)))
  return [...days].map(([day, items]) => (
    <section key={day} className="mt-8 first:mt-0">
      <h2 className="border-b-2 border-ink pb-2 text-section">{formatDay(day, 'long')}</h2>
      <ul>
        {items.map((entry) => <Entry key={entry.id} entry={entry} nameOf={nameOf} />)}
      </ul>
    </section>
  ))
}

function Entry({ entry, nameOf }: { entry: AuditEntry; nameOf: Map<number, string> }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const details = auditDetails(entry)
  const role = entry.actor_role && entry.actor_role in ROLE_NAMES ? ROLE_NAMES[entry.actor_role as keyof typeof ROLE_NAMES] : null
  const show = ({ field }: AuditDetail, value: unknown) =>
    field === 'staff_id' && typeof value === 'number' ? (nameOf.get(value) ?? `Staff number ${value}`) : auditValue(value, field)
  return (
    <li className="border-b border-line py-2.5">
      <p className="wrap-anywhere"><span className="font-semibold">{actorName(entry.actor)}</span> {auditSentence(entry)}</p>
      <div className="flex flex-wrap items-center gap-x-4 text-small">
        <p className="figures text-ink-soft">{formatTimestamp(entry.at).slice(-5)}{role && `, ${role.toLowerCase()}`}</p>
        {details.length > 0 && (
          <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} className="link min-h-7 pointer-coarse:min-h-11" onClick={() => setOpen(!open)}>
            {open ? 'Hide' : 'Show'} {details[0] && 'from' in details[0] ? 'before and after' : 'details'}
          </button>
        )}
      </div>
      {open && (
        <dl id={id} className="my-2 space-y-2 border-l-4 border-line pl-4 text-small">
          {details.map((detail) => (
            <div key={detail.field} className="grid gap-x-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <dt className="text-ink-soft first-letter:uppercase">{fieldName(detail.field)}</dt>
              <dd className="wrap-anywhere">
                {'from' in detail && <><span className="text-ink-soft">Before:</span> {show(detail, detail.from)}<br /><span className="text-ink-soft">After:</span> </>}
                <span className="font-semibold">{show(detail, detail.to)}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  )
}
