'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/choice'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { PageHeader } from '@/components/ui/page'
import { EmptyState, QueryView } from '@/components/ui/states'
import { Table } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { errorMessage } from '@/lib/api/client'
import { useDeleteStaff, useStaff, useUpdateStaff } from '@/lib/api/staff'
import type { Staff } from '@/lib/api/types'
import { count, departmentName, money } from '@/lib/format'
import { StaffForm } from './staff-form'
import { availabilityText, filterStaff } from './staff-text'

const KNOWN = ['housekeeping', 'front_desk', 'f_and_b', 'maintenance']

export function StaffView({ currency, isOwner }: { currency: string; isOwner: boolean }) {
  const query = useStaff(true)
  const done = useToast()
  const on = useUpdateStaff()
  const off = useDeleteStaff()
  const [text, setText] = useState('')
  const [department, setDepartment] = useState('')
  const [show, setShow] = useState<'active' | 'off'>('active')
  const [form, setForm] = useState<Staff | 'new' | null>(null)
  const [leaving, setLeaving] = useState<Staff | null>(null)

  return (
    <>
      <PageHeader title="Staff" intro="The draft planner uses the department, role and days off." actions={<Button variant="primary" onClick={() => setForm('new')}>Add a person</Button>} />
      <QueryView query={query}>
        {({ staff }) => {
          const departments = [...new Set([...KNOWN, ...staff.map((person) => person.department)])].sort()
          const people = filterStaff(staff, { text, department, active: show === 'active' })
          const switchedOff = staff.filter((person) => !person.is_active).length
          const noPay = people.filter((person) => person.hourly_rate === null).length
          return (
            <>
              <div className="mb-6 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,20rem)_16rem_auto]">
                <Field label="Search"><Input type="search" value={text} onChange={setText} placeholder="Name, role or email" /></Field>
                <Field label="Department"><Select value={department} onChange={setDepartment} placeholder="All departments" options={departments.map((key) => ({ value: key, label: departmentName(key) }))} /></Field>
                <SegmentedControl label="Show" value={show} onChange={setShow} options={[{ value: 'active', label: 'Working here' }, { value: 'off', label: `Switched off (${switchedOff})` }]} />
              </div>
              <p role="status" className="mb-3 text-small text-ink-soft">
                {count(people.length, 'person', 'people')}
                {noPay > 0 && `. The pay of ${noPay} is not set, so the staff cost of their weeks is not known.`}
              </p>
              {on.isError && <div className="mb-4"><Notice tone="error" title="Not switched on">{errorMessage(on.error)}</Notice></div>}
              {people.length === 0 ? (
                staff.length === 0 ? (
                  <EmptyState title="No staff yet" action={<Button variant="primary" onClick={() => setForm('new')}>Add the first person</Button>}>Add the people who work shifts. Then you can make a schedule.</EmptyState>
                ) : (
                  <EmptyState title={show === 'off' && switchedOff === 0 ? 'Nobody is switched off' : 'Nobody matches'} action={(text || department) && <Button onClick={() => { setText(''); setDepartment('') }}>Clear the search</Button>} />
                )
              ) : (
                <Table
                  caption="Staff"
                  rows={people}
                  rowKey={(person) => person.staff_id}
                  columns={[
                    { key: 'name', header: 'Name', render: (person) => <>{person.name}{person.email && <span className="block break-all text-small font-normal text-ink-soft">{person.email}</span>}</> },
                    { key: 'department', header: 'Department', render: (person) => <>{departmentName(person.department)}{person.role && <span className="block text-small text-ink-soft">{person.role}</span>}</> },
                    { key: 'when', header: 'Can work', render: (person) => availabilityText(person.availability) },
                    { key: 'pay', header: 'Pay for 1 hour', align: 'right', render: (person) => <span className="whitespace-nowrap">{money(person.hourly_rate, currency)}</span> },
                    { key: 'account', header: 'Login', render: (person) => (person.has_account ? 'Yes' : 'No login') },
                    {
                      key: 'actions', header: 'Actions', bare: true, align: 'right',
                      render: (person) => (
                        <div className="flex flex-wrap gap-2 md:justify-end">
                          {!person.is_active && (
                            <Button size="small" busy={on.isPending && on.variables.staff_id === person.staff_id} onClick={() => on.mutate({ staff_id: person.staff_id, is_active: true }, { onSuccess: () => done(`${person.name} is switched on again.`) })}>
                              Switch on<span className="sr-only"> {person.name}</span>
                            </Button>
                          )}
                          <Button size="small" onClick={() => setForm(person)}>Change<span className="sr-only"> {person.name}</span></Button>
                        </div>
                      ),
                    },
                  ]}
                />
              )}
              {form && (
                <StaffForm
                  person={form === 'new' ? null : form}
                  departments={departments}
                  currency={currency}
                  onClose={() => setForm(null)}
                  onSwitchOff={(person) => { off.reset(); setForm(null); setLeaving(person) }}
                />
              )}
            </>
          )
        }}
      </QueryView>
      {leaving && (
        <ConfirmDialog
          open
          danger
          title={`Switch off ${leaving.name}?`}
          confirmText="Switch off"
          busy={off.isPending}
          error={off.error}
          onClose={() => setLeaving(null)}
          onConfirm={() => off.mutate(leaving.staff_id, { onSuccess: ({ future_shifts }) => { setLeaving(null); done(`${leaving.name} is switched off.${future_shifts > 0 ? ` ${count(future_shifts, 'shift needs', 'shifts need')} somebody else.` : ''}`) } })}
        >
          <p>New drafts do not use {leaving.name} any more. Nothing is deleted, and you can switch them on again.</p>
          <p className="mt-2">Shifts that are already in the schedule stay there. <Link href="/schedule" prefetch={false} className="link">Check the schedule</Link> and give them to other people.</p>
          {leaving.has_account && (
            <p className="mt-2">Their login still works. {isOwner ? <><Link href="/settings/people" prefetch={false} className="link">Switch it off</Link> in People and access.</> : 'Ask the owner to switch it off in People and access.'}</p>
          )}
        </ConfirmDialog>
      )}
    </>
  )
}
