'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, NumberInput, Textarea } from '@/components/ui/field'
import { SourceLabel } from '@/components/ui/labels'
import { Notice } from '@/components/ui/notice'
import { useToast } from '@/components/ui/toast'
import { errorMessage, fieldErrors } from '@/lib/api/client'
import { useClearStaffCount, useSetStaffCount } from '@/lib/api/schedule'
import type { Schedule, StaffingDay } from '@/lib/api/types'
import { formatDay, formatEthiopian } from '@/lib/dates'
import { count, departmentName, readNumber, rooms } from '@/lib/format'
import { isDayOff, teams } from './plan'

const people = (value: number) => count(value, 'person', 'people')

type TeamPanelProps = {
  data: Schedule
  staffing: StaffingDay | undefined
  date: string
  department: string
  reasons: string[]
  isPast: boolean
  onAdd: (staffId: number) => void
  onClose: () => void
}

/** One department on one day: how many are needed, who could still work, and the manager's own number. */
export function TeamPanel({ data, staffing, date, department, reasons, isPast, onAdd, onClose }: TeamPanelProps) {
  const need = staffing?.departments.find((item) => item.department === department)
  const cover = data.coverage.find((item) => item.date === date && item.department === department)
  const needed = cover?.needed ?? null
  const working = new Set(data.shifts.filter((shift) => shift.date === date).map((shift) => shift.staff_id))
  const idle = (teams(data).find((team) => team.department === department)?.people ?? []).filter((person) => person.active && !working.has(person.staff_id))

  return (
    <Dialog open onClose={onClose} place="side" title={`${departmentName(department)}, ${formatDay(date, 'day')}`}>
      <div className="space-y-8">
        <section>
          <p className="text-small text-ink-soft">{formatEthiopian(date)}</p>
          <p className="mt-2 text-section">
            {needed === null ? `${people(cover?.assigned ?? 0)} on the schedule` : `${cover?.assigned ?? 0} of ${people(needed)} on the schedule`}
          </p>
          {need && need.needed !== null ? (
            <div className="mt-1 space-y-1">
              <SourceLabel source={need.approved === null ? 'forecast' : 'manager'} date={date}>
                {need.approved === null && staffing?.rooms != null && <span>({rooms(staffing.rooms)} expected)</span>}
              </SourceLabel>
              {need.approved !== null && <p>Reason: {need.reason}. The forecast says {people(need.recommended ?? 0)}.</p>}
            </div>
          ) : (
            <p className="mt-1 text-ink-soft">The need is not known. There is no forecast for this day.</p>
          )}
          {reasons.length > 0 && <p className="mt-2">{reasons.join(' ')}</p>}
        </section>

        <section>
          <h3 className="mb-1 text-base">No shift on this day</h3>
          {idle.length === 0 ? (
            <p>Everyone in this department has a shift.</p>
          ) : (
            <ul>
              {idle.map((person) => (
                <li key={person.staff_id} className="flex items-center justify-between gap-4 border-b border-line py-1.5">
                  <span className="min-w-0">
                    {person.name}
                    <span className="block text-small text-ink-soft">{isDayOff(person, date) ? 'Day off' : `${person.hours} hours this week`}</span>
                  </span>
                  <Button size="small" onClick={() => onAdd(person.staff_id)}>
                    Add shift<span className="sr-only"> for {person.name}</span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {need && need.needed !== null && !isPast && <TeamSize date={date} department={department} approved={need.approved} recommended={need.recommended} onDone={onClose} />}
      </div>
    </Dialog>
  )
}

type TeamSizeProps = { date: string; department: string; approved: number | null; recommended: number | null; onDone: () => void }
function TeamSize({ date, department, approved, recommended, onDone }: TeamSizeProps) {
  const set = useSetStaffCount()
  const clear = useClearStaffCount()
  const done = useToast()
  const [size, setSize] = useState(approved === null ? '' : String(approved))
  const [reason, setReason] = useState('')
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  const errors: Record<string, string | undefined> = fieldErrors(set.error, problems)
  const name = departmentName(department)

  const finish = (needed: number) => {
    done(`${name} on ${formatDay(date, 'day')} needs ${people(needed)} now.`)
    onDone()
  }
  const save = () => {
    const number = readNumber(size, { label: 'the number of people', min: 0, max: 500, whole: true })
    const missingReason = reason.trim() ? undefined : 'Write why. Others see this later.'
    setProblems({ approved_count: number.error, reason: missingReason })
    if (number.value !== null && !missingReason) {
      const needed = number.value
      set.mutate({ date, department, approved_count: needed, reason }, { onSuccess: () => finish(needed) })
    }
  }

  return (
    <section className="space-y-4 border-t-2 border-ink pt-4">
      <h3 className="text-base">Set the number of people yourself</h3>
      <Field label="People needed" error={errors.approved_count}>
        <NumberInput whole value={size} onChange={setSize} unit="people" />
      </Field>
      <Field label="Reason" error={errors.reason}>
        <Textarea rows={2} maxLength={500} value={reason} onChange={setReason} placeholder="For example: a wedding dinner" />
      </Field>
      {(errors.department ?? errors.date) && <Notice tone="error">{errors.department ?? errors.date}</Notice>}
      {set.isError && <Notice tone="error" title="Not saved">{errorMessage(set.error)}</Notice>}
      <Button variant="primary" busy={set.isPending} onClick={save}>Save the number</Button>
      {approved !== null && recommended !== null && (
        <div>
          <Button busy={clear.isPending} onClick={() => clear.mutate({ date, department }, { onSuccess: () => finish(recommended) })}>
            Go back to the forecast number, {people(recommended)}
          </Button>
          <p className="mt-1 text-small text-ink-soft">The number then follows the forecast again.</p>
          {clear.isError && <Notice tone="error" title="Not changed">{errorMessage(clear.error)}</Notice>}
        </div>
      )}
    </section>
  )
}
