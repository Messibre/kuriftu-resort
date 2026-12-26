'use client'
import { Button } from '@/components/ui/button'
import { SourceLabel } from '@/components/ui/labels'
import { cx } from '@/lib/cx'
import { daysInRange, formatDay, formatEthiopian, weekdayName } from '@/lib/dates'
import { departmentName, rooms } from '@/lib/format'
import { teams, type Gap } from './plan'
import { OtherDepartment, RuleMark, ShiftTimes, shiftLook, statusName } from './shift-parts'
import type { BoardProps } from './week-grid'

type DayListProps = BoardProps & { day: string; onDay: (day: string) => void; gaps: Gap[] }

/** One day at a time, for a phone. */
export function DayList({ data, today, staffing, holidays, warnings, savingId, onOpen, onAdd, onTeam, day, onDay, gaps }: DayListProps) {
  const days = daysInRange(data.start_date, data.end_date)
  const groups = teams(data)
  const home = new Map(groups.flatMap((group) => group.people.map((person) => [person.staff_id, group.department])))
  const expected = staffing.get(day)?.rooms

  return (
    <div>
      <div role="group" aria-label="Choose a day" className="grid grid-cols-7 border-b-2 border-ink">
        {days.map((date) => {
          const missing = gaps.some((gap) => gap.date === date)
          return (
            <button
              key={date}
              type="button"
              aria-pressed={date === day}
              aria-current={date === today ? 'date' : undefined}
              className={cx('flex min-h-16 min-w-0 flex-col items-center rounded-t pt-1.5', date === day ? 'bg-ink text-white' : 'hover:bg-sand')}
              onClick={() => onDay(date)}
            >
              <span className="text-label">{weekdayName(date).slice(0, 3)}</span>
              <span className={cx('figures font-semibold', date === today && 'underline decoration-2 underline-offset-4')}>{Number(date.slice(8))}</span>
              {missing && <span className={cx('size-2 rounded-full', date === day ? 'bg-white' : 'bg-warn')}><span className="sr-only">, shifts not filled</span></span>}
            </button>
          )
        })}
      </div>
      {gaps.length > 0 && (
        <p className="mt-1.5 flex items-center gap-2 text-label text-ink-soft">
          <span aria-hidden className="size-2 rounded-full bg-warn" /> Shifts are not filled on this day
        </p>
      )}

      <h2 id="schedule-day" tabIndex={-1} className="mt-5 text-section">{formatDay(day, 'long')}</h2>
      <p className="text-ink-soft">
        {formatEthiopian(day)}
        {holidays.has(day) && `. ${holidays.get(day)}`}
      </p>
      <p className="mt-1">{expected == null ? 'There is no forecast for this day.' : `${rooms(expected)} expected.`}</p>

      {groups.map(({ department }) => {
        const shifts = data.shifts
          .filter((shift) => shift.date === day && (shift.department || home.get(shift.staff_id)) === department)
          .sort((a, b) => a.shift_start.localeCompare(b.shift_start) || a.staff_name.localeCompare(b.staff_name))
        const cover = data.coverage.find((item) => item.date === day && item.department === department)
        const gap = gaps.find((item) => item.date === day && item.department === department)
        const manual = staffing.get(day)?.departments.some((item) => item.department === department && item.approved !== null)
        return (
          <section key={department} aria-label={departmentName(department)} className="mt-7">
            <div className="flex items-end justify-between gap-4">
              <h3 className="text-base">{departmentName(department)}</h3>
              <Button size="small" onClick={() => onTeam(day, department)}>
                {cover?.needed == null ? `${shifts.length} people` : `${cover.assigned} of ${cover.needed} people`}
                <span className="sr-only"> in {departmentName(department)}. See or change the need</span>
              </Button>
            </div>
            {manual && <SourceLabel source="manager" />}
            {gap && (
              <p className="mt-1">
                <span className="font-semibold text-warn">{gap.missing} missing.</span> {gap.reasons.join(' ')}
              </p>
            )}
            <ul className="mt-2 space-y-1.5">
              {shifts.map((shift) => (
                <li key={shift.id}>
                  <button
                    type="button"
                    className={cx('flex min-h-14 w-full items-center gap-3 rounded px-3 py-2 text-left', shiftLook(shift), shift.id === savingId && 'opacity-50')}
                    onClick={() => onOpen(shift)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{shift.staff_name}</span>
                      <OtherDepartment shift={shift} home={home.get(shift.staff_id) ?? ''} />
                    </span>
                    <RuleMark warnings={warnings[shift.id]} />
                    <span className="shrink-0 text-right">
                      <ShiftTimes shift={shift} />
                      <span className="block text-label font-normal">{statusName(shift)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="-ml-3 mt-1">
              <Button size="small" variant="quiet" onClick={() => onAdd({ department, date: day })}>
                Add a shift<span className="sr-only"> in {departmentName(department)}</span>
              </Button>
            </div>
          </section>
        )
      })}
    </div>
  )
}
