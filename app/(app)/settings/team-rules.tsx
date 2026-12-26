'use client'
import { useState } from 'react'
import { FormDialog } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, NumberInput } from '@/components/ui/field'
import { StatusText } from '@/components/ui/labels'
import { Notice } from '@/components/ui/notice'
import { Section } from '@/components/ui/page'
import { QueryView } from '@/components/ui/states'
import { Table } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { fieldErrors } from '@/lib/api/client'
import { useSaveStaffingRules, useSettings, useStaffingRules } from '@/lib/api/settings'
import type { StaffingRule } from '@/lib/api/types'
import { count, departmentName, money, number, readNumber } from '@/lib/format'
import { departmentKey, numberOf, peopleFor } from './rules'

const NEW: StaffingRule = {
  department: '', guest_ratio: 0, min_staff: 1, max_staff: null, hourly_rate: null, rate_confirmed: false, required_role: null, is_active: true,
}

export function TeamRules({ currency }: { currency: string }) {
  const query = useStaffingRules()
  const [editing, setEditing] = useState<StaffingRule | null>(null)
  return (
    <Section
      title="Team rules"
      note="How many people each department needs, and what an hour costs"
      actions={query.data && <Button size="small" onClick={() => setEditing(NEW)}>Add department</Button>}
    >
      <QueryView query={query}>
        {({ rules, saved }) => (
          <div className="space-y-5">
            {!saved && (
              <Notice tone="warn" title="These rules are only suggestions">
                They are not used yet. Change one and save it: then all of them are saved and used.
              </Notice>
            )}
            <p className="max-w-prose">
              The team for a day is the expected rooms divided by “rooms for one person”, but never smaller than the smallest team or bigger than the largest.
            </p>
            <Table
              caption="Team rules for each department"
              rows={rules}
              rowKey={(rule) => rule.department}
              columns={[
                {
                  key: 'department',
                  header: 'Department',
                  render: (rule) => (
                    <>
                      {departmentName(rule.department)}
                      {!rule.is_active && <span className="block text-small font-normal"><StatusText status="neutral">Not used</StatusText></span>}
                    </>
                  ),
                },
                { key: 'ratio', header: 'Rooms for one person', align: 'right', render: (rule) => number(rule.guest_ratio) },
                { key: 'min', header: 'Smallest team', align: 'right', render: (rule) => rule.min_staff },
                { key: 'max', header: 'Largest team', align: 'right', render: (rule) => rule.max_staff ?? 'No limit' },
                {
                  key: 'pay',
                  header: 'Pay for one hour',
                  align: 'right',
                  render: (rule) => (
                    <>
                      {money(rule.hourly_rate, currency)}
                      {rule.hourly_rate !== null && !rule.rate_confirmed && <span className="block text-small"><StatusText status="warn">Not confirmed, not used</StatusText></span>}
                    </>
                  ),
                },
                { key: 'role', header: 'Must include', render: (rule) => rule.required_role ?? 'Nobody special' },
                {
                  key: 'change',
                  header: 'Change',
                  bare: true,
                  align: 'right',
                  render: (rule) => <Button size="small" onClick={() => setEditing(rule)}>Change<span className="sr-only"> {departmentName(rule.department)}</span></Button>,
                },
              ]}
            />
            {editing && <RuleForm rule={editing} rules={rules} saved={saved} currency={currency} onClose={() => setEditing(null)} />}
          </div>
        )}
      </QueryView>
    </Section>
  )
}

type RuleFormProps = { rule: StaffingRule; rules: StaffingRule[]; saved: boolean; currency: string; onClose: () => void }

function RuleForm({ rule, rules, saved, currency, onClose }: RuleFormProps) {
  const isNew = rule === NEW
  const save = useSaveStaffingRules()
  const done = useToast()
  const settings = useSettings().data?.settings ?? []
  const totalRooms = settings.some((item) => item.key === 'total_rooms' && item.confirmed) ? numberOf(settings, 'total_rooms') : null
  const [name, setName] = useState('')
  const [ratio, setRatio] = useState(isNew ? '' : String(rule.guest_ratio))
  const [min, setMin] = useState(String(rule.min_staff))
  const [max, setMax] = useState(rule.max_staff === null ? '' : String(rule.max_staff))
  const [pay, setPay] = useState(rule.hourly_rate === null ? '' : String(rule.hourly_rate))
  const [role, setRole] = useState(rule.required_role ?? '')
  const [active, setActive] = useState(rule.is_active)
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  // The server names a field like rules.0.guest_ratio.
  const fromServer = Object.fromEntries(Object.entries(fieldErrors(save.error)).map(([key, text]) => [key.split('.').at(-1), text]))
  const errors: Record<string, string | undefined> = { ...fromServer, ...problems }

  const read = {
    guest_ratio: readNumber(ratio, { label: 'the number of rooms', min: 1, max: 1000 }),
    min_staff: readNumber(min, { label: 'the smallest team', min: 0, max: 500, whole: true }),
    max_staff: readNumber(max, { label: 'the largest team', min: 0, max: 500, whole: true, required: false }),
    hourly_rate: readNumber(pay, { label: 'the pay', min: 0, max: 10_000_000, required: false }),
  }
  const example = read.guest_ratio.value !== null && read.min_staff.value !== null && !read.max_staff.error && totalRooms !== null
    ? peopleFor(totalRooms, { guest_ratio: read.guest_ratio.value, min_staff: read.min_staff.value, max_staff: read.max_staff.value })
    : null

  const send = () => {
    const department = isNew ? departmentKey(name) : rule.department
    const found: Record<string, string | undefined> = Object.fromEntries(Object.entries(read).map(([key, answer]) => [key, answer.error]))
    if (!department) found.department = 'Type a name with 2 to 40 English letters.'
    else if (isNew && rules.some((item) => item.department === department)) found.department = 'This department is already in the list.'
    if (read.max_staff.value !== null && read.min_staff.value !== null && read.max_staff.value < read.min_staff.value) {
      found.max_staff = 'The largest team must not be smaller than the smallest team.'
    }
    setProblems(found)
    if (!department || read.guest_ratio.value === null || read.min_staff.value === null || Object.values(found).some(Boolean)) return
    const changed: StaffingRule = {
      ...rule, department, guest_ratio: read.guest_ratio.value, min_staff: read.min_staff.value, max_staff: read.max_staff.value,
      hourly_rate: read.hourly_rate.value, required_role: role.trim() || null, is_active: active,
    }
    // Saving confirms every pay that is sent, so the other departments go along only when nothing was saved before.
    const others = saved ? [] : rules.filter((item) => item.department !== department)
    save.mutate([changed, ...others], { onSuccess: () => { done(`${departmentName(department)} saved.`); onClose() } })
  }

  return (
    <FormDialog
      title={isNew ? 'Add department' : departmentName(rule.department)}
      place="side"
      onClose={onClose}
      saveText={isNew ? 'Add department' : 'Save and use'}
      onSave={send}
      busy={save.isPending}
      error={save.error}
    >
      {isNew && <Field label="Name of the department" hint="A department cannot be deleted later, only switched off." error={errors.department}><Input value={name} onChange={setName} maxLength={40} /></Field>}
      <Field label="Rooms for one person" hint="One person can look after this many guest rooms." error={errors.guest_ratio}>
        <NumberInput value={ratio} onChange={setRatio} unit="rooms" />
      </Field>
      <Field label="Smallest team" hint="People needed even on a very quiet day." error={errors.min_staff}><NumberInput whole value={min} onChange={setMin} unit="people" /></Field>
      <Field label="Largest team" optional hint="Leave it empty for no limit." error={errors.max_staff}><NumberInput whole value={max} onChange={setMax} unit="people" /></Field>
      {example !== null && totalRooms !== null && (
        <p role="status" className="rounded bg-aqua px-4 py-3">Example: with all {count(totalRooms, 'room')} full, this asks for {count(example, 'person', 'people')} on that day.</p>
      )}
      <Field
        label="Pay for one hour"
        optional
        hint={rule.hourly_rate !== null && !rule.rate_confirmed ? 'This is an old number. Check it: saving confirms it.' : 'Used to work out the staff cost.'}
        error={errors.hourly_rate}
      >
        <NumberInput value={pay} onChange={setPay} unit={currency} />
      </Field>
      <Field label="Must include" optional hint="A role that must be there once every day, written as in the staff list. For example: supervisor." error={errors.required_role}>
        <Input value={role} onChange={setRole} maxLength={120} />
      </Field>
      <Checkbox label="Use this department in plans" hint="When it is off, no team size, shifts or cost are planned for it." checked={active} onChange={setActive} />
    </FormDialog>
  )
}
