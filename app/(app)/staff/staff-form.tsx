'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Checkbox, Field, Input, NumberInput, Select } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { useToast } from '@/components/ui/toast'
import { errorMessage, fieldErrors } from '@/lib/api/client'
import { useAddStaff, useUpdateStaff } from '@/lib/api/staff'
import type { Staff } from '@/lib/api/types'
import { departmentName, readNumber } from '@/lib/format'
import { SHIFT_NAMES, SHIFT_TIMES, WEEK, readAvailability } from '@/lib/shifts'
import { toAvailability } from './staff-text'

type StaffFormProps = {
  person: Staff | null
  departments: string[]
  currency: string
  onClose: () => void
  onSwitchOff: (person: Staff) => void
}

const toggle = <Item,>(list: Item[], item: Item, on: boolean) => (on ? [...list, item] : list.filter((entry) => entry !== item))

export function StaffForm({ person, departments, currency, onClose, onSwitchOff }: StaffFormProps) {
  const add = useAddStaff()
  const update = useUpdateStaff()
  const { error, isPending } = person ? update : add
  const done = useToast()
  const before = readAvailability(person?.availability)
  const [name, setName] = useState(person?.name ?? '')
  const [department, setDepartment] = useState(person?.department ?? '')
  const [role, setRole] = useState(person?.role ?? '')
  const [email, setEmail] = useState(person?.email ?? '')
  const [pay, setPay] = useState(person?.hourly_rate == null ? '' : String(person.hourly_rate))
  const [daysOff, setDaysOff] = useState(before.daysOff)
  const [shifts, setShifts] = useState(before.shifts.length > 0 ? before.shifts : SHIFT_NAMES)
  const [hours, setHours] = useState(before.maxHours === null ? '' : String(before.maxHours))
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  const errors: Record<string, string | undefined> = { ...fieldErrors(error), ...problems }

  const save = () => {
    const rate = readNumber(pay, { label: 'the pay', min: 0, max: 10_000_000, required: false })
    const most = readNumber(hours, { label: 'the hours', min: 1, max: 48, required: false })
    const found = {
      name: name.trim() ? undefined : 'Type a name.',
      department: department ? undefined : 'Choose a department.',
      hourly_rate: rate.error,
      'availability.max_hours_week': most.error,
      'availability.shifts': shifts.length > 0 ? undefined : 'Choose at least one shift.',
      'availability.days_off': daysOff.length < 7 ? undefined : 'Leave at least one day to work.',
    }
    setProblems(found)
    if (Object.values(found).some(Boolean)) return
    const input = {
      name: name.trim(), department, role: role.trim() || null, email: email.trim() || null, hourly_rate: rate.value,
      availability: toAvailability({ daysOff, shifts, maxHours: most.value }),
    }
    const onSuccess = () => {
      done(person ? `Saved: ${input.name}.` : `${input.name} is added.`)
      onClose()
    }
    if (person) update.mutate({ staff_id: person.staff_id, ...input }, { onSuccess })
    else add.mutate({ ...input, is_active: true }, { onSuccess })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      place="side"
      title={person ? `Change ${person.name}` : 'Add a person'}
      actions={
        <>
          {person?.is_active && (
            <div className="mr-auto">
              <Button variant="quiet" onClick={() => onSwitchOff(person)}>Switch off</Button>
            </div>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" busy={isPending} onClick={save}>{person ? 'Save' : 'Add person'}</Button>
        </>
      }
    >
      <div className="space-y-5">
        <Field label="Name" error={errors.name}><Input value={name} onChange={setName} maxLength={120} autoComplete="off" /></Field>
        <Field label="Department" error={errors.department}>
          <Select value={department} placeholder="Choose a department" options={departments.map((key) => ({ value: key, label: departmentName(key) }))} onChange={setDepartment} />
        </Field>
        <Field label="Role" optional hint="Write it the same way for everyone, for example receptionist." error={errors.role}>
          <Input value={role} onChange={setRole} maxLength={500} autoComplete="off" />
        </Field>
        <Field label="Email" optional error={errors.email}><Input type="email" value={email} onChange={setEmail} autoComplete="off" autoCapitalize="none" /></Field>
        <Field label="Pay for one hour" optional hint="Only the owner and managers see this. It is used for the staff cost." error={errors.hourly_rate}>
          <NumberInput value={pay} onChange={setPay} unit={currency} />
        </Field>

        <Choices title="Days off" hint="The planner never gives a shift on these days." error={errors['availability.days_off']}>
          <div className="grid grid-cols-2 gap-x-4">
            {WEEK.map(({ key, label }) => <Checkbox key={key} label={label} checked={daysOff.includes(key)} onChange={(on) => setDaysOff(toggle(daysOff, key, on))} />)}
          </div>
        </Choices>
        <Choices title="Shifts this person can work" error={errors['availability.shifts']}>
          {SHIFT_NAMES.map((key) => (
            <Checkbox key={key} label={`${SHIFT_TIMES[key].label}, ${SHIFT_TIMES[key].start} to ${SHIFT_TIMES[key].end}`} checked={shifts.includes(key)} onChange={(on) => setShifts(toggle(shifts, key, on))} />
          ))}
        </Choices>
        <Field label="Most hours in 7 days" optional hint="Nobody gets more than 48 hours." error={errors['availability.max_hours_week']}>
          <NumberInput value={hours} onChange={setHours} unit="hours" />
        </Field>
        {error && <Notice tone="error" title="Not saved">{errorMessage(error)}</Notice>}
      </div>
    </Dialog>
  )
}

function Choices({ title, hint, error, children }: { title: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="font-semibold">{title}</legend>
      {hint && <p className="text-small text-ink-soft">{hint}</p>}
      {children}
      {error && <p role="alert" className="text-small font-semibold text-bad">{error}</p>}
    </fieldset>
  )
}
