'use client'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { SetupNotice } from '@/components/ui/notice'
import { Columns, Section } from '@/components/ui/page'
import { SourceLabel, SourceMark } from '@/components/ui/labels'
import { EmptyState, QueryView } from '@/components/ui/states'
import { useToday } from '@/lib/api/today'
import type { AuditEntry, Decision, ForecastDay, OnShift, Today } from '@/lib/api/types'
import { actorName, auditSentence } from '@/lib/audit-text'
import { cx } from '@/lib/cx'
import { formatDay, formatEthiopian, formatTimestamp, readableDays } from '@/lib/dates'
import { DEMAND_NAMES, departmentName, percent, rooms } from '@/lib/format'

export function TodayView({ today, isOwner }: { today: string; isOwner: boolean }) {
  const query = useToday()
  const day = query.data?.today ?? today
  return (
    <>
      <header className="mb-6">
        <h1 className="text-title">{formatDay(day, 'long')}</h1>
        <p className="mt-1 text-ink-soft">
          {formatEthiopian(day)}
          {query.data?.holiday && `. ${query.data.holiday.name}${query.data.holiday.tentative ? ' (date may move by a day)' : ''}`}
        </p>
        {query.data && query.data.events.length > 0 && <p className="mt-1">Today: {query.data.events.join(', ')}</p>}
      </header>
      <QueryView query={query}>
        {(data) => (
          <div>
            {data.missing.length > 0 && (
              <div className="mb-8">
                <SetupNotice missing={data.missing} canFix={isOwner} />
              </div>
            )}
            <Rooms data={data} />
            <Decisions items={data.decisions} />
            <Columns>
              <WhoWorks people={data.on_shift} />
              <Changes entries={data.changes} />
            </Columns>
          </div>
        )}
      </QueryView>
    </>
  )
}

function Rooms({ data }: { data: Today }) {
  const now = data.occupancy
  if (!now) {
    return (
      <Section title="Expected rooms">
        <EmptyState title="No forecast yet">The forecast shows here when a forecast model is ready.</EmptyState>
      </Section>
    )
  }
  const hasPercent = now.occupancy_pct !== null
  return (
    <Section title="Expected rooms tonight">
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <div>
          <p className="figures text-big font-semibold">{hasPercent ? percent(now.occupancy_pct) : Math.round(now.rooms)}</p>
          <p className="mt-3 text-section">
            {hasPercent ? `full, ${rooms(now.rooms)}` : 'rooms'}
            {now.demand && `. ${DEMAND_NAMES[now.demand]} day`}
          </p>
          {now.lower !== null && now.upper !== null && (
            <p className="mt-1">Likely between {Math.round(now.lower)} and {rooms(now.upper)}</p>
          )}
          <p className="mt-3">
            <SourceLabel source={now.source} date={data.today} />
          </p>
        </div>
        <Week days={now.week} />
      </div>
    </Section>
  )
}

/** The next seven days. The filled part of each bar is the share of rooms, and the number is written above it. */
function Week({ days }: { days: ForecastDay[] }) {
  const most = Math.max(1, ...days.map((day) => day.rooms))
  const events = days.flatMap((day) => [
    ...(day.holiday ? [{ date: day.date, text: `${day.holiday.name}${day.holiday.tentative ? ' (date may move)' : ''}` }] : []),
    ...day.events.map((text) => ({ date: day.date, text })),
  ])
  return (
    <div className="min-w-0">
      <h3 className="mb-3 text-base">Next 7 days</h3>
      <ol className="grid grid-cols-7 gap-1 sm:gap-3">
        {days.map((day) => {
          const share = Math.max(2, Math.min(100, day.occupancy_pct ?? (day.rooms / most) * 100))
          return (
            <li key={day.date} className="min-w-0 text-center">
              <p className={cx('figures text-small sm:text-base', day.demand === 'high' && 'font-bold')}>
                {day.occupancy_pct === null ? Math.round(day.rooms) : percent(day.occupancy_pct)}
              </p>
              <svg aria-hidden viewBox="0 0 10 100" preserveAspectRatio="none" className="mt-1 h-20 w-full border-b border-ink">
                <rect x="1" width="8" height="100" className="fill-sand" />
                <rect x="1" width="8" y={100 - share} height={share} className={day.demand === 'high' ? 'fill-lake' : 'fill-lake/50'} />
              </svg>
              <p className="mt-1.5 text-label font-semibold">{day.weekday.slice(0, 3)}</p>
              <p className="text-label text-ink-soft">{formatDay(day.date, 'short')}</p>
              <p className="mt-1 text-label font-semibold">{day.demand === 'high' ? 'Busy' : ''}</p>
              {day.source === 'manager' && (
                <p className="flex justify-center py-1">
                  <SourceMark source="manager" />
                  <span className="sr-only">Set by manager</span>
                </p>
              )}
            </li>
          )
        })}
      </ol>
      {days.some((day) => day.source === 'manager') && (
        <p className="mt-2 text-small text-ink-soft">
          <SourceMark source="manager" /> A manager set the number for this day.
        </p>
      )}
      {events.length > 0 && (
        <ul className="mt-4 text-small">
          {events.map((event) => (
            <li key={event.date + event.text} className="py-0.5">
              <span className="font-semibold">{formatDay(event.date, 'day')}</span> {event.text}
            </li>
          ))}
        </ul>
      )}
      <Link href="/forecast" prefetch={false} className="link mt-3 inline-block py-2 font-semibold">
        See the full forecast
      </Link>
    </div>
  )
}

function Decisions({ items }: { items: Decision[] }) {
  return (
    <Section title="Needs a decision">
      {items.length === 0 ? (
        <p>Nothing is waiting for you.</p>
      ) : (
        <ul className="-mt-2">
          {items.map((item) => (
            <li key={item.kind} className="border-b border-line last:border-0">
              <Link href={item.href} prefetch={false} className="-mx-3 flex min-h-16 items-center gap-4 rounded px-3 py-3 hover:bg-sand">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-lake underline decoration-1 underline-offset-4">{item.title}</span>
                  <span className="block text-small text-ink-soft">{readableDays(item.detail)}</span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-lake" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

const SHIFT_STATE = { now: 'Working now', later: 'Starts later', finished: 'Finished' } as const

function WhoWorks({ people }: { people: OnShift[] }) {
  const groups = [...new Set(people.map((person) => person.department))].map((department) => ({
    department,
    people: people.filter((person) => person.department === department).sort((a, b) => a.shift_start.localeCompare(b.shift_start)),
  }))
  return (
    <Section title="On shift today" note="From the published schedule. Last night's shifts show until they end.">
      {groups.length === 0 ? (
        <p>
          No published shifts for today.{' '}
          <Link href="/schedule" prefetch={false} className="link inline-block py-1">Open the schedule</Link>
        </p>
      ) : (
        groups.map((group) => (
          <div key={group.department} className="mt-4 first:mt-0">
            <h3 className="text-base">{departmentName(group.department)}</h3>
            <ul>
              {group.people.map((person) => (
                <li key={`${person.staff_id}-${person.shift_start}`} className="flex justify-between gap-4 border-b border-line py-2">
                  <span className="min-w-0">{person.name}</span>
                  <span className="shrink-0 text-right">
                    <span className="figures block">{person.shift_start} to {person.shift_end}</span>
                    <span className={cx('block text-small', person.state === 'now' ? 'font-semibold' : 'text-ink-soft')}>{SHIFT_STATE[person.state]}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </Section>
  )
}

function Changes({ entries }: { entries: AuditEntry[] }) {
  return (
    <Section title="What changed">
      {entries.length === 0 ? (
        <p>No changes yet.</p>
      ) : (
        <ul className="-mt-2">
          {entries.map((entry) => (
            <li key={entry.id} className="border-b border-line py-2.5">
              <p>
                <span className="font-semibold">{actorName(entry.actor)}</span> {auditSentence(entry)}
              </p>
              <p className="figures text-small text-ink-soft">{formatTimestamp(entry.at)}</p>
            </li>
          ))}
        </ul>
      )}
      <Link href="/audit-log" prefetch={false} className="link mt-2 inline-block py-2 font-semibold">See all changes</Link>
    </Section>
  )
}
