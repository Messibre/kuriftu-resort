'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { DateInput, Field, Input, Select } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { errorMessage, fieldErrors } from '@/lib/api/client'
import { useAddShift, useUpdateShift } from '@/lib/api/schedule'
import type { Schedule, Shift, ShiftResult } from '@/lib/api/types'
import { addDays, formatDay, isDay } from '@/lib/dates'
import { departmentName } from '@/lib/format'
import { SHIFT_NAMES, SHIFT_TIMES, endsNextDay, readAvailability, shiftNameOf } from '@/lib/shifts'
import { isDayOff } from './plan'

export type NewShift = { staff_id?: number; department?: string; date: string }

type ShiftFormProps = {
  data: Schedule
  start: NewShift | Shift
  warnings?: string[]
  /** Loads the schedule again when we do not know if the change arrived. */
  onUnsure: () => void
  onClose: () => void
  onDelete: () => void
  onSaved: (result: ShiftResult, before: Shift | null) => void
}

const SOURCES = {
  manual: 'Added or changed by hand. A new draft keeps it.',
  generated: 'Made by the draft planner. A new draft replaces it, unless you change it here.',
  legacy: 'From the old schedule. A new draft replaces it, unless you change it here.',
}
const TIME_OPTIONS = [
  ...SHIFT_NAMES.map((name) => ({ value: name as string, label: `${SHIFT_TIMES[name].label}, ${SHIFT_TIMES[name].start} to ${SHIFT_TIMES[name].end}` })),
  { value: 'other', label: 'Other times' },
]

export function ShiftForm({ data, start, warnings, onUnsure, onClose, onDelete, onSaved }: ShiftFormProps) {
  const shift = 'id' in start ? start : null
  const add = useAddShift()
  const update = useUpdateShift()
  const { error, isPending } = shift ? update : add

  const first = data.staff.find((person) => person.staff_id === start.staff_id)
  const [staffId, setStaffId] = useState(first ? String(first.staff_id) : '')
  const [date, setDate] = useState(start.date)
  const [time, setTime] = useState<string>(shift ? (shiftNameOf(shift) ?? 'other') : (readAvailability(first?.availability).shifts[0] ?? 'morning'))
  const [from, setFrom] = useState(shift?.shift_start ?? '08:00')
  const [to, setTo] = useState(shift?.shift_end ?? '16:00')
  const [department, setDepartment] = useState(start.department ?? first?.department ?? '')
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  const errors: Record<string, string | undefined> = { ...fieldErrors(error), ...problems }

  const person = data.staff.find((item) => String(item.staff_id) === staffId)
  const template = SHIFT_NAMES.find((name) => name === time)
  const times = template ? { shift_start: SHIFT_TIMES[template].start, shift_end: SHIFT_TIMES[template].end } : { shift_start: from, shift_end: to }
  const departments = [...new Set([...data.coverage, ...data.staff].map((item) => item.department))].sort()
  // People of the chosen department come first, because they are the usual choice.
  const people = [...data.staff].sort((a, b) => Number(b.department === start.department) - Number(a.department === start.department))

  const save = () => {
    const found = {
      staff_id: person ? undefined : 'Choose a person.',
      date: isDay(date) ? undefined : 'Choose a day.',
      shift_start: times.shift_start ? undefined : 'Type a start time.',
      shift_end: times.shift_end ? undefined : 'Type an end time.',
    }
    setProblems(found)
    if (!person || Object.values(found).some(Boolean)) return
    const input = { staff_id: person.staff_id, date, ...times, department: department || person.department }
    if (shift && Object.entries(input).every(([key, value]) => shift[key as keyof typeof input] === value)) return onClose()
    const done = { onSuccess: (result: ShiftResult) => onSaved(result, shift), onError: onUnsure }
    if (shift) update.mutate({ id: shift.id, ...input }, done)
    else add.mutate(input, done)
  }

  return (
    <Dialog
      open
      onClose={onClose}
      place="side"
      title={shift ? 'Change or move a shift' : 'Add a shift'}
      actions={
        <>
          {shift && (
            <div className="mr-auto">
              <Button variant="quiet" onClick={onDelete}>Delete</Button>
            </div>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" busy={isPending} onClick={save}>{shift ? 'Save change' : 'Add shift'}</Button>
        </>
      }
    >
      <div className="space-y-5">
        {shift?.status === 'published' && (
          <Notice tone="warn" title="This shift is published">
            {person && person.staff_id !== shift.staff_id ? `${shift.staff_name} and ${person.name} see` : `${shift.staff_name} sees`} the change at once, as soon as you save.
          </Notice>
        )}
        {warnings && warnings.length > 0 && (
          <Notice tone="warn" title="When this was saved, it broke a rule">{warnings.join(' ')}</Notice>
        )}
        <Field label="Person" error={errors.staff_id}>
          <Select
            value={staffId}
            placeholder="Choose a person"
            options={people.map((item) => ({ value: String(item.staff_id), label: `${item.name}, ${departmentName(item.department)}` }))}
            onChange={(value) => {
              setStaffId(value)
              const next = data.staff.find((item) => String(item.staff_id) === value)
              if (next) setDepartment(next.department)
            }}
          />
        </Field>
        <Field label="Day" error={errors.date} hint={person && isDay(date) && isDayOff(readAvailability(person.availability), date) ? `This is a day off for ${person.name}.` : undefined}>
          <DateInput value={date} onChange={setDate} />
        </Field>
        <Field label="Time" error={template ? (errors.shift_start ?? errors.shift_end) : undefined} hint={template === 'night' && isDay(date) ? `Ends on ${formatDay(addDays(date, 1), 'day')}.` : undefined}>
          <Select value={time} options={TIME_OPTIONS} onChange={setTime} />
        </Field>
        {!template && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Starts" error={errors.shift_start}>
              <Input type="time" value={from} onChange={setFrom} />
            </Field>
            <Field label="Ends" error={errors.shift_end}>
              <Input type="time" value={to} onChange={setTo} />
            </Field>
            {from && to && from !== to && isDay(date) && endsNextDay(times) && <p className="col-span-2 -mt-2 text-small text-ink-soft">Ends on {formatDay(addDays(date, 1), 'day')}.</p>}
          </div>
        )}
        <Field label="Works in" error={errors.department} hint={person && department && department !== person.department ? `${person.name} usually works in ${departmentName(person.department)}.` : undefined}>
          <Select value={department} placeholder={person ? undefined : 'Choose a department'} options={departments.map((key) => ({ value: key, label: departmentName(key) }))} onChange={setDepartment} />
        </Field>
        <p className="text-small text-ink-soft">
          {shift ? (shift.status === 'published' ? 'Published. A new draft keeps it.' : `Draft. ${SOURCES[shift.source]}`) : 'It is added as a draft. Staff see it after you publish.'}
        </p>
        {error && <Notice tone="error" title="Not saved">{errorMessage(error)}</Notice>}
      </div>
    </Dialog>
  )
}
