'use client'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { StatusText } from '@/components/ui/labels'
import { Notice, SetupNotice } from '@/components/ui/notice'
import { Section } from '@/components/ui/page'
import { ExportMenu } from '@/components/ui/range'
import { QueryView, Skeleton } from '@/components/ui/states'
import { useToast } from '@/components/ui/toast'
import { ApiError, errorMessage } from '@/lib/api/client'
import { useHolidays } from '@/lib/api/events'
import { useRevenue } from '@/lib/api/revenue'
import { useDeleteShift, useGenerateSchedule, usePublishSchedule, useSchedule, useStaffing, useUpdateShift } from '@/lib/api/schedule'
import type { GenerateResult, PublishResult, Schedule, Shift, ShiftResult } from '@/lib/api/types'
import { addDays, formatDay, formatEthiopian, formatRange, startOfWeek } from '@/lib/dates'
import { count, departmentName, money } from '@/lib/format'
import { DayList } from './day-list'
import { draftEffect, gaps, isAt, weekFrom, weekRange, withShift, type Gap, type Place } from './plan'
import { ShiftForm, type NewShift } from './shift-form'
import { Legend, shiftTitle } from './shift-parts'
import { TeamPanel } from './team-panel'
import { WeekGrid } from './week-grid'

const shiftsText = (value: number) => count(value, 'shift')
const peopleText = (value: number) => count(value, 'person', 'people')

type Open =
  | { kind: 'shift'; start: NewShift | Shift }
  | { kind: 'delete'; shift: Shift }
  | { kind: 'move'; shift: Shift; to: Place }
  | { kind: 'not-moved'; shift: Shift; message: string; known: boolean }
  | { kind: 'check'; shift: Shift; before: Shift | null; warnings: string[] }
  | { kind: 'team'; date: string; department: string }
  | { kind: 'generate' }
  | { kind: 'publish' }

export function ScheduleView({ today, currency, isOwner }: { today: string; currency: string; isOwner: boolean }) {
  const params = useSearchParams()
  const monday = weekFrom(params.get('week'), today)
  const range = weekRange(monday)
  const schedule = useSchedule(range)
  const go = (week: string) => window.history.pushState(null, '', `/schedule?week=${week}`)
  const thisWeek = startOfWeek(today)

  return (
    <>
      <header className="mb-5">
        <h1 className="text-title">Schedule</h1>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div aria-live="polite">
            <p className="text-section font-semibold">{formatRange(range.start_date, range.end_date)}</p>
            <p className="text-small text-ink-soft">{formatEthiopian(range.start_date, false)} to {formatEthiopian(range.end_date)}</p>
          </div>
          <nav aria-label="Weeks" className="no-print flex gap-2">
            <Button icon={<ChevronLeft aria-hidden className="size-4" />} onClick={() => go(addDays(monday, -7))}>Previous</Button>
            <Button disabled={monday === thisWeek} onClick={() => go(thisWeek)}>This week</Button>
            <Button onClick={() => go(addDays(monday, 7))}>Next <ChevronRight aria-hidden className="size-4" /></Button>
          </nav>
        </div>
      </header>
      <QueryView query={schedule} loading={<Skeleton lines={8} label="Loading the schedule" />}>
        {(data) => (
          <Week
            data={data}
            today={today}
            currency={currency}
            isOwner={isOwner}
            ready={!schedule.isPlaceholderData}
            reload={async () => (await schedule.refetch()).data ?? null}
          />
        )}
      </QueryView>
    </>
  )
}

type WeekProps = {
  data: Schedule
  today: string
  currency: string
  isOwner: boolean
  ready: boolean
  reload: () => Promise<Schedule | null>
}

function Week({ data, today, currency, isOwner, ready, reload }: WeekProps) {
  const range = { start_date: data.start_date, end_date: data.end_date }
  const client = useQueryClient()
  const done = useToast()
  // The address follows a moment later, so the day itself is state: a fast second tap must not open yesterday's shift.
  const [picked, setPicked] = useState(useSearchParams().get('day'))
  const staffing = new Map(useStaffing(range).data?.days.map((item) => [item.date, item]))
  const holidays = new Map(useHolidays(range).data?.holidays.map((item) => [item.date, item.tentative ? `${item.name} (date may move)` : item.name]))
  const generate = useGenerateSchedule()
  const publish = usePublishSchedule()
  const move = useUpdateShift()
  const remove = useDeleteShift()

  const [open, setOpen] = useState<Open | null>(null)
  // The server gives reasons and warnings only in the answer to a change, so they are kept while the page is open.
  const [unfilled, setUnfilled] = useState<GenerateResult['unfilled']>([])
  const [published, setPublished] = useState<{ week: string; result: PublishResult } | null>(null)
  const [warnings, setWarnings] = useState<Record<number, string[]>>({})
  const [moving, setMoving] = useState<{ shift: Shift; to: Place } | null>(null)
  const close = () => setOpen(null)

  // A dialog gives the focus back by itself. When its shift moved or is gone, the focus goes to the same place in the list.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !open && document.activeElement === document.body) {
      for (const selector of ['[data-cell][tabindex="0"]', '#schedule-day']) document.querySelector<HTMLElement>(selector)?.focus()
    }
    wasOpen.current = open !== null
  }, [open])

  const start = today > data.start_date ? today : data.start_date
  const isPast = data.end_date < today
  const day = picked && picked >= data.start_date && picked <= data.end_date ? picked : isPast ? data.start_date : start
  const missing = gaps(data, unfilled)
  const missingCount = missing.reduce((sum, gap) => sum + gap.missing, 0)
  const needKnown = data.coverage.some((item) => item.needed !== null)
  const drafts = data.shifts.filter((shift) => shift.status === 'draft')
  const effect = draftEffect(data.shifts, start)
  const weekText = formatRange(data.start_date, data.end_date)
  // While the server works, the shift stands in the new place. If the server says no, it goes back by itself.
  const shown = moving ? { ...data, shifts: data.shifts.map((shift) => (shift.id === moving.shift.id ? { ...shift, ...moving.to } : shift)) } : data

  const onSaved = ({ shift, warnings: found }: ShiftResult, before: Shift | null, text: string) => {
    client.setQueriesData<Schedule>({ queryKey: ['schedule'] }, (old) => old && withShift(old, shift))
    setWarnings((old) => ({ ...old, [shift.id]: found }))
    move.reset()
    remove.reset()
    if (found.length > 0) setOpen({ kind: 'check', shift, before, warnings: found })
    else {
      close()
      done(text)
    }
  }

  const send = (shift: Shift, to: Place) => {
    setMoving({ shift, to })
    close()
    move.mutate({ id: shift.id, ...to }, {
      onSuccess: (result) => {
        setMoving(null)
        onSaved(result, shift, `Moved: ${shiftTitle(result.shift)}.`)
      },
      onError: (error) => void notMoved(shift, to, error),
    })
  }
  /** "No answer" can mean both. So we look at the schedule again before we say what happened. */
  const notMoved = async (shift: Shift, to: Place, error: Error) => {
    const unsure = error instanceof ApiError && error.code === 'service_down' && navigator.onLine
    const fresh = unsure ? await reload() : null
    if (!unsure) void reload()
    setMoving(null)
    const now = fresh?.shifts.find((item) => item.id === shift.id)
    if (now && isAt(now, to)) return done(`Moved: ${shiftTitle(now)}.`)
    const message = now ? 'The server did not answer. We looked again: the shift is still in its old place.' : errorMessage(error)
    setOpen({ kind: 'not-moved', shift, message, known: !unsure || now !== undefined })
  }

  const undo = ({ shift, before }: { shift: Shift; before: Shift | null }) => {
    if (!before) {
      remove.mutate(shift.id, { onSuccess: () => { close(); done('The shift was taken away again.') } })
      return
    }
    const { id, staff_id, date, shift_start, shift_end, department } = before
    move.mutate({ id, staff_id, date, shift_start, shift_end, department }, {
      onSuccess: (result) => {
        client.setQueriesData<Schedule>({ queryKey: ['schedule'] }, (old) => old && withShift(old, result.shift))
        setWarnings((old) => ({ ...old, [id]: result.warnings }))
        close()
        done(`Changed back: ${shiftTitle(result.shift)}.`)
      },
    })
  }

  const onDay = (next: string) => {
    setPicked(next)
    window.history.replaceState(null, '', `/schedule?week=${data.start_date}&day=${next}`)
  }

  const board = {
    data: shown, today, staffing, holidays, warnings, savingId: moving?.shift.id ?? null,
    onOpen: (shift: Shift) => { if (!moving) setOpen({ kind: 'shift', start: shift }) },
    onAdd: (place: NewShift) => setOpen({ kind: 'shift', start: place }),
    onTeam: (date: string, department: string) => setOpen({ kind: 'team', date, department }),
  }

  return (
    <>
      <div className="mb-6 space-y-4 empty:hidden">
        <SetupNotice missing={data.missing} canFix={isOwner} />
        {isPast && <Notice>This week is over. You can still correct a shift, so hours and cost stay right. Staff see changes in published shifts.</Notice>}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <ul className="space-y-1">
          {data.shifts.length === 0 && <li className="font-semibold">{isPast ? 'There were no shifts in this week.' : 'There are no shifts in this week yet.'}</li>}
          {data.shifts.length > 0 && needKnown && (
            <li>
              {missingCount > 0 ? (
                <StatusText status="warn"><a href="#not-filled" className="underline underline-offset-4">{shiftsText(missingCount)} not filled</a></StatusText>
              ) : (
                <StatusText status="ok">Every team has enough people.</StatusText>
              )}
            </li>
          )}
          {data.shifts.length > 0 && (
            <li>
              {drafts.length > 0
                ? `${count(drafts.length, 'shift is a draft', 'shifts are drafts')}. Staff cannot see ${drafts.length === 1 ? 'it' : 'them'} yet.`
                : 'All shifts are published.'}
              {drafts.length > 0 && data.published_count > 0 && ` ${count(data.published_count, 'is', 'are')} published.`}
            </li>
          )}
          {data.shifts.length > 0 && <Cost range={range} currency={currency} />}
        </ul>
        <div className="no-print flex flex-wrap gap-3">
          {!isPast && (
            <Button variant={data.shifts.length > 0 ? 'secondary' : 'primary'} disabled={!ready} onClick={() => { generate.reset(); setOpen({ kind: 'generate' }) }}>
              {data.shifts.length > 0 ? 'Make a new draft' : 'Make a draft'}
            </Button>
          )}
          {drafts.length > 0 && (
            <Button variant="primary" disabled={!ready} onClick={() => { publish.reset(); setOpen({ kind: 'publish' }) }}>
              Publish {shiftsText(drafts.length)}
            </Button>
          )}
        </div>
      </div>
      <div role="status" className="mt-4 empty:hidden">
        {published?.week === data.start_date && (
          <Notice title={`${shiftsText(published.result.published)} published`} action={<Button size="small" onClick={() => setPublished(null)}>Close</Button>}>
            {published.result.message}
          </Notice>
        )}
      </div>

      <div className="mt-8">
        <div className="hidden lg:block">
          <Legend />
          <WeekGrid {...board} onDrop={(shift, to) => (shift.status === 'published' ? setOpen({ kind: 'move', shift, to }) : send(shift, to))} />
        </div>
        <div className="lg:hidden">
          <DayList {...board} day={day} gaps={data.shifts.length > 0 ? missing : []} onDay={onDay} />
        </div>
      </div>

      {data.shifts.length > 0 && missing.length > 0 && <NotFilled gaps={missing} onOpen={board.onTeam} />}
      <Section title="Download this week" note="The file has drafts too.">
        <ExportMenu kind="schedule" range={range} />
      </Section>

      {open?.kind === 'shift' && (
        <ShiftForm
          data={data}
          start={open.start}
          warnings={'id' in open.start ? warnings[open.start.id] : undefined}
          onUnsure={() => void reload()}
          onClose={close}
          onDelete={() => { remove.reset(); if ('id' in open.start) setOpen({ kind: 'delete', shift: open.start }) }}
          onSaved={(result, before) => onSaved(result, before, `Saved: ${shiftTitle(result.shift)}.`)}
        />
      )}
      {open?.kind === 'team' && (
        <TeamPanel
          data={data}
          staffing={staffing.get(open.date)}
          date={open.date}
          department={open.department}
          reasons={missing.find((gap) => gap.date === open.date && gap.department === open.department)?.reasons ?? []}
          isPast={open.date < today}
          onAdd={(staff_id) => setOpen({ kind: 'shift', start: { staff_id, date: open.date, department: open.department } })}
          onClose={close}
        />
      )}
      {open?.kind === 'delete' && (
        <ConfirmDialog
          open
          danger
          title="Delete this shift?"
          confirmText="Delete shift"
          busyText="Deleting…"
          busy={remove.isPending}
          error={remove.error}
          onClose={close}
          onConfirm={() => remove.mutate(open.shift.id, { onSuccess: () => { close(); done(`Deleted: ${shiftTitle(open.shift)}.`) }, onError: () => void reload() })}
        >
          <p className="font-semibold">{shiftTitle(open.shift)}</p>
          <p className="mt-1">{open.shift.status === 'published' ? `This shift is published. ${open.shift.staff_name} sees at once that it is gone.` : 'This is a draft. Staff have not seen it.'}</p>
        </ConfirmDialog>
      )}
      {open?.kind === 'move' && (
        <ConfirmDialog open title="Move a published shift?" confirmText="Move shift" onClose={close} onConfirm={() => send(open.shift, open.to)}>
          <MoveText shift={open.shift} to={open.to} data={data} />
        </ConfirmDialog>
      )}
      {open?.kind === 'not-moved' && (
        <Dialog
          open
          title={open.known ? 'The shift was not moved' : 'We do not know if the shift was moved'}
          onClose={close}
          actions={<Button variant="primary" onClick={() => setOpen({ kind: 'shift', start: data.shifts.find((item) => item.id === open.shift.id) ?? open.shift })}>Open the shift</Button>}
        >
          <Notice tone="error">{open.message}</Notice>
          <p className="mt-4">{open.known ? 'It is still here' : 'It was here'}: {shiftTitle(open.shift)}.</p>
        </Dialog>
      )}
      {open?.kind === 'check' && (
        <Dialog
          open
          title="Saved, but please check"
          onClose={close}
          actions={
            <>
              <Button busy={move.isPending || remove.isPending} busyText="Undoing…" onClick={() => undo(open)}>{open.before ? 'Change it back' : 'Take it away again'}</Button>
              <Button variant="primary" onClick={close}>Keep it</Button>
            </>
          }
        >
          <p className="font-semibold">{shiftTitle(open.shift)}</p>
          <ul className="mt-3 space-y-1">
            {open.warnings.map((text) => <li key={text}><StatusText status="warn">{text}</StatusText></li>)}
          </ul>
          <p className="mt-3">The shift is saved. You decide if this is all right.</p>
          {(move.error ?? remove.error) && <div className="mt-4"><Notice tone="error" title="Not changed back">{errorMessage(move.error ?? remove.error)}</Notice></div>}
        </Dialog>
      )}
      {open?.kind === 'publish' && (
        <ConfirmDialog
          open
          title={`Publish ${shiftsText(drafts.length)}?`}
          confirmText={`Publish ${shiftsText(drafts.length)}`}
          busyText="Publishing…"
          busy={publish.isPending}
          error={publish.error}
          onClose={close}
          onConfirm={() => publish.mutate(range, { onSuccess: (result) => { close(); setPublished({ week: data.start_date, result }) }, onError: () => void reload() })}
        >
          <p>{shiftsText(drafts.length)} for {peopleText(new Set(drafts.map((shift) => shift.staff_id)).size)}, {weekText}.</p>
          <p className="mt-2">They see their shifts at once. {data.email.message}</p>
          {missingCount > 0 && <p className="mt-2 font-semibold text-warn">{shiftsText(missingCount)} not filled. You can add people later.</p>}
        </ConfirmDialog>
      )}
      {open?.kind === 'generate' && (
        <ConfirmDialog
          open
          title={`Make a draft for ${formatRange(start, data.end_date)}`}
          confirmText="Make the draft"
          busyText="Making the draft…"
          busy={generate.isPending}
          error={generate.error}
          onClose={close}
          onConfirm={() =>
            generate.mutate({ start_date: start, end_date: data.end_date }, {
              onSuccess: (result) => {
                const left = result.unfilled.reduce((sum, item) => sum + item.missing, 0)
                setUnfilled((old) => [...old.filter((item) => item.date < start || item.date > data.end_date), ...result.unfilled])
                close()
                done(`Draft ready: ${shiftsText(result.created)} made, ${result.kept} kept, ${left} not filled.`)
              },
              onError: () => void reload(),
            })}
        >
          <p>The planner fills each day from:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>the expected rooms and how many people each department needs</li>
            <li>the department and role of each person</li>
            <li>days off, possible shifts and most hours from the Staff page</li>
            <li>at least 11 hours of rest, at most 48 hours and one free day in any 7 days</li>
          </ul>
          <p className="mt-4">
            {effect.replaced > 0 ? `${count(effect.replaced, 'old draft shift is', 'old draft shifts are')} replaced. ` : ''}
            {effect.kept > 0 ? `${count(effect.kept, 'shift stays', 'shifts stay')}, because ${effect.kept === 1 ? 'it is' : 'they are'} published or made by hand. ` : ''}
            Nothing is published. You check the draft first.
          </p>
        </ConfirmDialog>
      )}
    </>
  )
}

function MoveText({ shift, to, data }: { shift: Shift; to: Place; data: Schedule }) {
  const name = data.staff.find((person) => person.staff_id === to.staff_id)?.name ?? shift.staff_name
  return (
    <>
      <p>From {shift.staff_name}, {formatDay(shift.date, 'day')}</p>
      <p className="font-semibold">to {name}, {formatDay(to.date, 'day')}</p>
      <p className="mt-2">{name === shift.staff_name ? `${name} sees` : `${shift.staff_name} and ${name} see`} the change at once.</p>
    </>
  )
}

/** Only shown when the server knows the pay of everyone who works. */
function Cost({ range, currency }: { range: { start_date: string; end_date: string }; currency: string }) {
  const labour = useRevenue(range).data?.labour
  if (!labour) return null
  if (labour.planned_cost === null) return <li>Staff cost: not known. {labour.message}</li>
  return <li>Planned staff cost: <span className="figures font-semibold">{money(labour.planned_cost, currency)}</span>. {labour.message}</li>
}

function NotFilled({ gaps: list, onOpen }: { gaps: Gap[]; onOpen: (date: string, department: string) => void }) {
  return (
    <Section id="not-filled" title="Not filled" note="Compared with the people needed for the expected rooms.">
      <ul className="-mt-2">
        {list.map((gap) => (
          <li key={gap.date + gap.department} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-line py-2.5">
            <div className="min-w-0">
              <p className="font-semibold">{formatDay(gap.date, 'day')}, {departmentName(gap.department)}: {gap.missing} missing</p>
              <p className="text-small text-ink-soft">{gap.reasons.join(' ')}</p>
            </div>
            <Button size="small" onClick={() => onOpen(gap.date, gap.department)}>
              See who is free<span className="sr-only">, {departmentName(gap.department)} on {formatDay(gap.date, 'day')}</span>
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  )
}
