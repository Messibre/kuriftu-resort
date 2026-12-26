'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { StatusText } from '@/components/ui/labels'
import { Notice } from '@/components/ui/notice'
import { PageHeader, Section } from '@/components/ui/page'
import { EmptyState, QueryView } from '@/components/ui/states'
import { errorMessage } from '@/lib/api/client'
import { useMarkRead, useNotifications } from '@/lib/api/notifications'
import { useMyShifts } from '@/lib/api/schedule'
import type { DateRange, MyShift, Notification, Role } from '@/lib/api/types'
import { formatDay, formatEthiopian, readableDays } from '@/lib/dates'
import { departmentName } from '@/lib/format'
import { useHydrated } from '@/lib/api/hooks'
import { endDay, endsNextDay } from '@/lib/shifts'
import { byWeek, daysAway, newsMark, resortMinute, shiftNews, sortShifts } from './when'

export function MyShiftsView({ range, serverTime, role }: { range: DateRange; serverTime: number; role: Role }) {
  const query = useMyShifts(range)
  const now = resortMinute(useServerTime(serverTime))
  const today = now.slice(0, 10)
  const notifications = useNotifications().data?.notifications
  const news = shiftNews((useHydrated() && notifications) || [])

  return (
    <>
      <PageHeader title="My shifts" />
      <QueryView query={query}>
        {({ linked, shifts }) => {
          if (!linked) return <NotLinked role={role} />
          const { next, isNow, later, earlier } = sortShifts(shifts, now)
          return (
            <>
              <div className="mb-6 empty:hidden">{news.length > 0 && <News items={news} />}</div>
              {next ? (
                <NextShift shift={next} isNow={isNow} today={today} mark={newsMark(next, news)} />
              ) : (
                <EmptyState title="You have no shifts coming up">Your shifts show here as soon as your manager publishes them.</EmptyState>
              )}
              {byWeek(later, today).map((week) => (
                <Section key={week.monday} title={week.title}>
                  <ShiftList shifts={week.shifts} news={news} />
                </Section>
              ))}
              {earlier.length > 0 && (
                <details className="mt-10 border-t-2 border-ink">
                  <summary className="min-h-11 py-3 font-semibold">Earlier shifts, last 30 days ({earlier.length})</summary>
                  <ShiftList shifts={earlier} news={[]} />
                </details>
              )}
            </>
          )
        }}
      </QueryView>
    </>
  )
}

/** The clock of the server, so a phone with a wrong clock still shows the right next shift. */
function useServerTime(serverTime: number) {
  const [time, setTime] = useState(serverTime)
  useEffect(() => {
    const difference = serverTime - Date.now()
    const update = () => setTime(Date.now() + difference)
    const timer = setInterval(update, 30_000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [serverTime])
  return time
}

const Times = ({ shift }: { shift: MyShift }) => <span className="figures whitespace-nowrap">{shift.shift_start} to {shift.shift_end}</span>
const Mark = ({ mark }: { mark: 'New' | 'Changed' | null }) => mark && <StatusText status={mark === 'Changed' ? 'warn' : 'ok'}>{mark}</StatusText>

function NextShift({ shift, isNow, today, mark }: { shift: MyShift; isNow: boolean; today: string; mark: 'New' | 'Changed' | null }) {
  return (
    <section aria-label={isNow ? 'Your shift now' : 'Your next shift'} className="rounded bg-aqua px-5 py-5 sm:max-w-xl">
      <p className="flex items-center gap-3 font-semibold">
        {isNow ? 'You work now' : `Next shift: ${daysAway(shift.date, today).toLowerCase()}`} <Mark mark={mark} />
      </p>
      <h2 className="mt-3 text-title">{formatDay(shift.date, 'long')}</h2>
      <p>{formatEthiopian(shift.date)}</p>
      <p className="mt-4 text-figure font-semibold"><Times shift={shift} /></p>
      {endsNextDay(shift) && <p className="mt-1 font-semibold">Ends on {formatDay(endDay(shift), 'day')} at {shift.shift_end}</p>}
      <p className="mt-1 text-section">{departmentName(shift.department)}</p>
    </section>
  )
}

function ShiftList({ shifts, news }: { shifts: MyShift[]; news: Notification[] }) {
  return (
    <ul className="-mt-2 sm:max-w-xl">
      {shifts.map((shift) => (
        <li key={shift.id} className="flex items-start justify-between gap-4 border-b border-line py-3">
          <div>
            <p className="flex flex-wrap items-center gap-x-2 font-semibold">{formatDay(shift.date, 'day')} <Mark mark={newsMark(shift, news)} /></p>
            <p className="text-small text-ink-soft">{formatEthiopian(shift.date)}</p>
          </div>
          <div className="text-right">
            <p className="font-semibold"><Times shift={shift} /></p>
            <p className="text-small text-ink-soft">
              {endsNextDay(shift) && <>Ends {formatDay(endDay(shift), 'day')}. </>}
              {departmentName(shift.department)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

function News({ items }: { items: Notification[] }) {
  const read = useMarkRead()
  const [problem, setProblem] = useState<unknown>(null)
  const seen = async () => {
    setProblem(null)
    try {
      for (const item of items) await read.mutateAsync(item.id)
    } catch (error) {
      setProblem(error)
    }
  }
  const texts = [...new Set(items.map((item) => readableDays(item.message)))]
  return (
    <Notice
      tone={items.some((item) => item.title === 'A shift changed') ? 'warn' : 'info'}
      title={items.some((item) => item.title === 'A shift changed') ? 'Your shifts changed' : 'You have new shifts'}
      action={<Button size="small" busy={read.isPending} onClick={() => void seen()}>I have seen this</Button>}
    >
      {texts.map((text) => <p key={text}>{text}</p>)}
      {problem !== null && <p role="alert" className="font-semibold text-bad">{errorMessage(problem)}</p>}
    </Notice>
  )
}

function NotLinked({ role }: { role: Role }) {
  return role === 'owner' ? (
    <EmptyState title="Your login is not connected to a person on the staff list">
      If you work shifts too, connect your login in{' '}
      <Link href="/settings/people" prefetch={false} className="link">People and access</Link>. Then your shifts show here.
    </EmptyState>
  ) : (
    <EmptyState title="We do not know yet which shifts are yours">
      Your login is not connected to your name on the staff list. Ask the owner to connect it in “People and access”. Then your shifts show here.
    </EmptyState>
  )
}
