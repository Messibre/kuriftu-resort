'use client'
import { Plus } from 'lucide-react'
import { useState, type DragEvent, type KeyboardEvent } from 'react'
import { SourceMark } from '@/components/ui/labels'
import type { Schedule, Shift, StaffingDay } from '@/lib/api/types'
import { cx } from '@/lib/cx'
import { daysInRange, formatDay, formatEthiopian, weekdayName } from '@/lib/dates'
import { departmentName, number } from '@/lib/format'
import { isAt, isDayOff, teams, type Person, type Place } from './plan'
import { OtherDepartment, RuleMark, ShiftTimes, shiftLabel, shiftLook, statusName } from './shift-parts'

export type BoardProps = {
  data: Schedule
  today: string
  staffing: Map<string, StaffingDay>
  holidays: Map<string, string>
  warnings: Record<number, string[]>
  /** The shift that is being moved right now. */
  savingId: number | null
  onOpen: (shift: Shift) => void
  onAdd: (place: { staff_id?: number; department: string; date: string }) => void
  onTeam: (date: string, department: string) => void
}

/** Moves the keyboard between cells with the arrow keys. The whole table is one stop for the Tab key. */
function moveFocus(event: KeyboardEvent<HTMLTableElement>) {
  const target = event.target as HTMLElement
  const step = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[event.key]
  const [row, column] = (target.dataset.cell ?? '').split(':').map(Number)
  if (!step || row === undefined || column === undefined || Number.isNaN(row)) return
  event.preventDefault()
  const next = event.currentTarget.querySelector<HTMLElement>(`[data-cell="${row + step[0]!}:${column + step[1]!}"]`)
  next?.focus()
}

export function WeekGrid({ onDrop, ...props }: BoardProps & { onDrop: (shift: Shift, place: Place) => void }) {
  const { data, today, staffing, holidays, warnings, savingId, onOpen, onAdd, onTeam } = props
  const days = daysInRange(data.start_date, data.end_date)
  const [active, setActive] = useState('0:0')
  const [dragged, setDragged] = useState<Shift | null>(null)
  const [over, setOver] = useState<string | null>(null)

  const groups = teams(data)
  const needKnown = data.coverage.some((item) => item.needed !== null)
  // Row numbers for the arrow keys: one row for each department and one for each person.
  const firstRow = groups.map((_, index) => groups.slice(0, index).reduce((sum, group) => sum + group.people.length + 1, 0))
  const stop = (row: number, column: number) => ({ 'data-cell': `${row}:${column}`, tabIndex: active === `${row}:${column}` ? 0 : -1 })
  const todayLook = (date: string) => date === today && 'bg-sand/60'

  const cell = (person: Person, row: number, date: string, column: number) => {
    const place = { staff_id: person.staff_id, date }
    const key = `${row}:${column}`
    const shifts = data.shifts.filter((shift) => isAt(shift, place))
    const accepts = dragged !== null && person.active && !isAt(dragged, place)
    const drop = (event: DragEvent) => {
      event.preventDefault()
      if (dragged) onDrop(dragged, place)
      setDragged(null)
      setOver(null)
    }
    return (
      <td
        key={date}
        role="gridcell"
        className={cx('h-12 border-b border-line p-0.5 align-middle', todayLook(date), over === key && 'outline-3 -outline-offset-3 outline-lake')}
        onDragOver={accepts ? (event) => { event.preventDefault(); if (over !== key) setOver(key) } : undefined}
        onDrop={accepts ? drop : undefined}
      >
        {shifts.map((shift) => (
          // Not a <button>: some browsers cannot drag a button.
          <div
            key={shift.id}
            role="button"
            data-cell={key}
            tabIndex={active === key ? 0 : -1}
            draggable={savingId === null}
            className={cx(
              'flex min-h-11 cursor-grab items-center justify-center gap-1 rounded px-1 py-0.5 text-center text-small leading-tight hover:border-ink',
              shiftLook(shift),
              shift.id === savingId && 'opacity-50',
              dragged?.id === shift.id && 'opacity-40',
            )}
            onClick={() => onOpen(shift)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              onOpen(shift)
            }}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData('text/plain', String(shift.id))
              setDragged(shift)
            }}
            onDragEnd={() => { setDragged(null); setOver(null) }}
          >
            <span>
              <span className="sr-only">{person.name}, {formatDay(date, 'day')}, {statusName(shift)}, </span>
              <span className="block font-semibold">{shiftLabel(shift)}</span>
              <span className="text-label"><ShiftTimes shift={shift} /></span>
              <OtherDepartment shift={shift} home={person.department} />
              {shift.id === savingId && <span className="block text-label">Moving…</span>}
            </span>
            <RuleMark warnings={warnings[shift.id]} />
          </div>
        ))}
        {shifts.length === 0 && person.active && (
          <button
            type="button"
            {...stop(row, column)}
            className="group flex h-11 w-full items-center justify-center rounded text-label text-ink-soft hover:bg-sand"
            onClick={() => onAdd({ ...place, department: person.department })}
          >
            <span className="sr-only">Add a shift for {person.name}, {formatDay(date, 'day')}</span>
            {isDayOff(person, date) && <span className="group-hover:hidden group-focus-visible:hidden">Day off</span>}
            <Plus aria-hidden className={cx('size-4', isDayOff(person, date) ? 'hidden group-hover:block group-focus-visible:block' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-60')} />
          </button>
        )}
        {shifts.length === 0 && !person.active && <span className="sr-only">No shift</span>}
      </td>
    )
  }

  return (
    <table
      // eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- one Tab stop and arrow keys make this a grid
      role="grid"
      aria-label={`Shifts from ${formatDay(data.start_date)} to ${formatDay(data.end_date)}`}
      className="w-full table-fixed border-separate border-spacing-0"
      onKeyDown={moveFocus}
      onFocus={(event) => {
        const at = (event.target as HTMLElement).dataset.cell
        if (at) setActive(at)
      }}
    >
      <colgroup>
        <col className="w-40 xl:w-44" />
        {days.map((date) => <col key={date} />)}
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className="sticky top-0 z-10 border-b-2 border-ink bg-paper py-2 pr-2 text-left align-bottom text-small font-normal text-ink-soft">
            Expected rooms, from the forecast or a manager
          </th>
          {days.map((date) => (
            <th key={date} scope="col" className="sticky top-0 z-10 border-b-2 border-ink bg-paper px-1 py-2 align-bottom">
              <span className="block">{weekdayName(date).slice(0, 3)} <span className="whitespace-nowrap">{formatDay(date, 'short')}</span></span>
              <span className="block text-label font-normal text-ink-soft">{formatEthiopian(date, false)}</span>
              {holidays.has(date) && <span className="block text-label">{holidays.get(date)}</span>}
              <span className="figures block text-label font-normal">
                {date === today ? 'Today, ' : ''}
                {staffing.get(date)?.rooms == null ? 'no forecast' : `${number(Math.round(staffing.get(date)!.rooms!))} rooms`}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      {groups.map((group, index) => {
        const row = firstRow[index]!
        return (
          <tbody key={group.department}>
            <tr>
              <th scope="row" className="border-b border-ink pb-2 pr-2 pt-6 text-left align-bottom">
                {departmentName(group.department)}
                <span className="block text-label font-normal text-ink-soft">{needKnown ? 'people needed' : 'people on shift'}</span>
              </th>
              {days.map((date, column) => (
                <td key={date} role="gridcell" className={cx('border-b border-ink p-0.5 pt-4 align-bottom', todayLook(date))}>
                  <Need {...{ data, date, today }} department={group.department} staffing={staffing.get(date)} stop={stop(row, column)} onTeam={onTeam} />
                </td>
              ))}
            </tr>
            {group.people.map((person, at) => (
              <tr key={person.staff_id}>
                <th scope="row" className="border-b border-line py-1 pr-2 text-left text-small font-semibold">
                  {person.name}
                  <span className="figures block text-label font-normal text-ink-soft">{person.active ? `${number(person.hours)} hours` : 'Switched off'}</span>
                </th>
                {days.map((date, column) => cell(person, row + at + 1, date, column))}
              </tr>
            ))}
          </tbody>
        )
      })}
    </table>
  )
}

type NeedProps = {
  data: Schedule
  date: string
  department: string
  staffing: StaffingDay | undefined
  stop: { 'data-cell': string; tabIndex: number }
  onTeam: BoardProps['onTeam']
}
function Need({ data, date, department, staffing, stop, onTeam }: NeedProps) {
  const cover = data.coverage.find((item) => item.date === date && item.department === department)
  const assigned = cover?.assigned ?? 0
  const missing = Math.max(0, (cover?.needed ?? 0) - assigned)
  const manual = staffing?.departments.some((item) => item.department === department && item.approved !== null)
  return (
    <button type="button" {...stop} className="min-h-11 w-full rounded px-1 py-1 text-center text-small leading-tight hover:bg-sand" onClick={() => onTeam(date, department)}>
      <span className="sr-only">{departmentName(department)}, {formatDay(date, 'day')}: </span>
      <span className="figures font-semibold underline decoration-edge decoration-1 underline-offset-4">
        {cover?.needed == null ? assigned : `${assigned} of ${cover.needed}`}
      </span>
      {manual && <> <SourceMark source="manager" /><span className="sr-only"> need set by a manager</span></>}
      {missing > 0 && data.shifts.length > 0 && <span className="block font-semibold text-warn">{missing} missing</span>}
    </button>
  )
}
