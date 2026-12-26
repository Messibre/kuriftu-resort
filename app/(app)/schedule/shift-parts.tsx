import { TriangleAlert } from 'lucide-react'
import { SourceMark } from '@/components/ui/labels'
import type { Shift } from '@/lib/api/types'
import { cx } from '@/lib/cx'
import { formatDay } from '@/lib/dates'
import { departmentName } from '@/lib/format'
import { SHIFT_TIMES, endDay, endsNextDay, shiftNameOf } from '@/lib/shifts'

/** A draft has a broken line and no fill. A published shift has a full line and a fill. */
export const shiftLook = (shift: Pick<Shift, 'status'>) =>
  shift.status === 'draft' ? 'border-2 border-dashed border-edge bg-sheet' : 'border-2 border-lake bg-aqua'

export function ShiftTimes({ shift }: { shift: Pick<Shift, 'date' | 'shift_start' | 'shift_end'> }) {
  return (
    <span className="figures">
      <span className="whitespace-nowrap">{shift.shift_start} to</span> <span className="whitespace-nowrap">{shift.shift_end}</span>
      {endsNextDay(shift) && <span className="sr-only"> on {formatDay(endDay(shift), 'day')}</span>}
    </span>
  )
}

export const shiftLabel = (shift: Shift) => {
  const name = shiftNameOf(shift)
  return name ? SHIFT_TIMES[name].label : 'Other'
}

export const statusName = (shift: Pick<Shift, 'status'>) => (shift.status === 'draft' ? 'Draft' : 'Published')

/** "Hana Example, Wed 13 Jan, 08:00 to 16:00" */
export const shiftTitle = (shift: Shift) => `${shift.staff_name}, ${formatDay(shift.date, 'day')}, ${shift.shift_start} to ${shift.shift_end}`

export function RuleMark({ warnings }: { warnings: string[] | undefined }) {
  if (!warnings?.length) return null
  return (
    <span className="inline-flex shrink-0 text-warn">
      <TriangleAlert aria-hidden className="size-4" />
      <span className="sr-only">Please check: {warnings.join(' ')}</span>
    </span>
  )
}

export function OtherDepartment({ shift, home }: { shift: Shift; home: string }) {
  if (!shift.department || shift.department === home) return null
  return <span className="block text-label font-normal">in {departmentName(shift.department)}</span>
}

export function Legend() {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-small">
      {(['draft', 'published'] as const).map((status) => (
        <span key={status} className="flex items-center gap-2">
          <span aria-hidden className={cx('inline-block h-6 w-10 rounded', shiftLook({ status }))} />
          {status === 'draft' ? 'Draft. Only managers see it.' : 'Published. Staff see it.'}
        </span>
      ))}
      <span className="flex items-center gap-2"><SourceMark source="manager" /> Need set by a manager</span>
      <span className="text-ink-soft">Drag a shift to another day or person, or open it to change it. Arrow keys work too.</span>
    </div>
  )
}
