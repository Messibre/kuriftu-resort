'use client'
import { useState, type ReactNode } from 'react'
import { OLD_DATA_CHANGED, useOldItems } from '@/components/shell/old-data-notice'
import { Button, LinkButton } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Field, Select } from '@/components/ui/field'
import { Section } from '@/components/ui/page'
import { EmptyState, ErrorState, SlowNotice } from '@/components/ui/states'
import { Table, type Column } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { errorMessage, fieldErrors } from '@/lib/api/client'
import { useApprovePrice, usePricing } from '@/lib/api/pricing'
import { useAddShift, useSetStaffCount } from '@/lib/api/schedule'
import { useStaff } from '@/lib/api/staff'
import type { Staff } from '@/lib/api/types'
import { formatDay, formatEthiopian } from '@/lib/dates'
import { count, departmentName, money } from '@/lib/format'
import {
  countToSend, priceToSend, removeOldItem, shiftToSend, type OldCount, type OldItem, type OldPrice, type OldShift, type OldUnreadable,
} from '@/lib/old-local-data'

function forget(items: OldItem[]) {
  for (const item of items) removeOldItem(window.localStorage, item)
  window.dispatchEvent(new Event(OLD_DATA_CHANGED))
}

/** Sends items one after the other. A local copy goes only after the server saved that item. */
function useSender<Item extends OldItem>(send: (item: Item) => Promise<unknown>) {
  const done = useToast()
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const start = async (items: Item[]) => {
    if (busy) return
    setBusy(true)
    setErrors({})
    let sent = 0
    for (const item of items) {
      try {
        await send(item)
        forget([item])
        sent += 1
      } catch (error) {
        setErrors((all) => ({ ...all, [item.id]: Object.values(fieldErrors(error)).join(' ') || errorMessage(error) }))
      }
    }
    setBusy(false)
    if (sent > 0) done(`The server saved ${count(sent, 'change')}.`)
  }
  return { busy, errors, start }
}

const dayColumn = <Item extends { date: string }>(): Column<Item> => ({
  key: 'date',
  header: 'Day',
  render: (item) => (
    <>
      {formatDay(item.date)}
      <span className="block text-small font-normal text-ink-soft">{formatEthiopian(item.date)}</span>
    </>
  ),
})

type ListProps<Item extends OldItem> = {
  title: string
  note: string
  items: Item[]
  columns: Column<Item>[]
  /** Left out for damaged items: those can only be deleted. */
  send?: (item: Item) => Promise<unknown>
  canSend?: (item: Item) => boolean
  children?: ReactNode
}
function OldList<Item extends OldItem>({ title, note, items, columns, send, canSend = () => true, children }: ListProps<Item>) {
  const sender = useSender(send ?? (() => Promise.reject(new Error('Nothing to send'))))
  const [deleting, setDeleting] = useState<Item[]>([])
  const ready = items.filter(canSend)
  return (
    <Section
      title={title}
      note={note}
      actions={
        <>
          <Button size="small" disabled={sender.busy} onClick={() => setDeleting(items)}>Delete all</Button>
          {send && (
            <Button size="small" variant="primary" busy={sender.busy} busyText="Sending…" disabled={ready.length === 0} onClick={() => void sender.start(ready)}>
              Send {ready.length} of {items.length}
            </Button>
          )}
        </>
      }
    >
      {children}
      <Table
        caption={title}
        rows={items}
        rowKey={(item) => item.id}
        columns={[
          ...columns,
          {
            key: 'actions',
            header: 'Send or delete',
            align: 'right',
            bare: true,
            render: (item) => (
              <div>
                <div className="flex gap-2 max-md:mt-2 md:justify-end">
                  {send && <Button size="small" disabled={sender.busy || !canSend(item)} onClick={() => void sender.start([item])}>Send</Button>}
                  <Button size="small" variant="quiet" disabled={sender.busy} onClick={() => setDeleting([item])}>Delete</Button>
                </div>
                {sender.errors[item.id] && <p role="alert" className="mt-1 text-small font-semibold text-bad">Not sent. {sender.errors[item.id]}</p>}
              </div>
            ),
          },
        ]}
      />
      <ConfirmDialog
        open={deleting.length > 0}
        onClose={() => setDeleting([])}
        title={`Delete ${count(deleting.length, 'old change')}?`}
        confirmText="Delete"
        danger
        onConfirm={() => {
          forget(deleting)
          setDeleting([])
        }}
      >
        They are only in this browser. You cannot get them back.
      </ConfirmDialog>
    </Section>
  )
}

export function OldDataReview() {
  const items = useOldItems()
  const of = <Kind extends OldItem['kind']>(kind: Kind) => items.filter((item): item is Extract<OldItem, { kind: Kind }> => item.kind === kind)
  const [prices, counts, shifts, unreadable] = [of('price'), of('count'), of('shift'), of('unreadable')]
  if (items.length === 0) {
    return (
      <EmptyState title="Nothing left to look at" action={<LinkButton href="/">Go to Today</LinkButton>}>
        This browser has no more changes from the old website.
      </EmptyState>
    )
  }
  return (
    <div>
      {prices.length > 0 && <Prices items={prices} />}
      {counts.length > 0 && <Counts items={counts} />}
      {shifts.length > 0 && <Shifts items={shifts} />}
      {unreadable.length > 0 && <Unreadable items={unreadable} />}
    </div>
  )
}

function Prices({ items }: { items: OldPrice[] }) {
  const pricing = usePricing(1)
  const approve = useApprovePrice()
  const [roomType, setRoomType] = useState('')
  const types = pricing.data?.room_types ?? []
  return (
    <OldList
      title="Prices"
      note="The old website did not keep the room type. Choose it before you send."
      items={items}
      canSend={() => roomType !== ''}
      send={(item) => approve.mutateAsync(priceToSend(item, roomType))}
      columns={[
        dayColumn(),
        { key: 'price', header: 'Price', align: 'right', render: (item) => money(item.price, pricing.data?.currency ?? '') },
        { key: 'reason', header: 'Reason', render: (item) => item.reason || 'No reason written' },
      ]}
    >
      <div className="mb-4 max-w-xs">
        {pricing.isError ? (
          <ErrorState error={pricing.error} onRetry={() => void pricing.refetch()} retrying={pricing.isFetching} />
        ) : (
          <Field label="Room type for these prices" hint={pricing.data && types.length === 0 ? 'No room types yet. Add price rules under Forecast and prices first.' : undefined}>
            <Select
              value={roomType}
              onChange={setRoomType}
              placeholder={pricing.isPending ? 'Loading room types…' : 'Choose a room type'}
              disabled={types.length === 0}
              options={types.map((type) => ({ value: type, label: type }))}
            />
          </Field>
        )}
        {pricing.isPending && <SlowNotice />}
      </div>
    </OldList>
  )
}

function Counts({ items }: { items: OldCount[] }) {
  const save = useSetStaffCount()
  return (
    <OldList
      title="Team sizes"
      note="How many people were planned for a department on one day."
      items={items}
      send={(item) => save.mutateAsync(countToSend(item))}
      columns={[
        dayColumn(),
        { key: 'department', header: 'Department', render: (item) => departmentName(item.department) },
        { key: 'count', header: 'People', align: 'right', render: (item) => item.count },
        { key: 'reason', header: 'Reason', render: (item) => item.reason || 'No reason written' },
      ]}
    />
  )
}

/** The old numbers can belong to someone else now, so the name must match too. */
const findPerson = (item: OldShift, staff: Staff[]) => {
  const name = item.staffName.toLowerCase()
  const same = staff.filter((person) => person.name.trim().toLowerCase() === name)
  return (same.find((person) => person.staff_id === item.staffId) ?? (same.length === 1 ? same[0] : undefined))?.staff_id
}

function Shifts({ items }: { items: OldShift[] }) {
  const staff = useStaff()
  const add = useAddShift()
  const people = staff.data?.staff ?? []
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const personFor = (item: OldShift) => chosen[item.id] ?? String(findPerson(item, people) ?? '')
  return (
    <OldList
      title="Shifts"
      note="These become drafts in the schedule. Publish them there when they are right."
      items={items}
      canSend={(item) => personFor(item) !== ''}
      send={(item) => add.mutateAsync(shiftToSend(item, Number(personFor(item))))}
      columns={[
        dayColumn(),
        { key: 'time', header: 'Time', render: (item) => <span className="figures">{item.start} to {item.end}</span> },
        { key: 'department', header: 'Department', render: (item) => (item.department ? departmentName(item.department) : 'Not known') },
        {
          key: 'person',
          header: 'Person',
          render: (item) => (
            <div className="max-w-xs">
              <Select
                aria-label={`Person for ${formatDay(item.date)}, ${item.start}`}
                value={personFor(item)}
                onChange={(value) => setChosen({ ...chosen, [item.id]: value })}
                placeholder={staff.isPending ? 'Loading staff…' : item.staffName ? `${item.staffName}: choose who this is` : 'Choose a person'}
                options={people.map((person) => ({ value: String(person.staff_id), label: `${person.name}, ${departmentName(person.department)}` }))}
              />
            </div>
          ),
        },
      ]}
    >
      {staff.isError && (
        <div className="mb-4">
          <ErrorState error={staff.error} onRetry={() => void staff.refetch()} retrying={staff.isFetching} />
        </div>
      )}
    </OldList>
  )
}

function Unreadable({ items }: { items: OldUnreadable[] }) {
  return (
    <OldList
      title="Cannot be read"
      note="These are damaged. They cannot be sent. Copy what you need, then delete them."
      items={items}
      columns={[{ key: 'raw', header: 'What is stored', render: (item) => <code className="text-small font-normal wrap-anywhere">{item.raw || 'Empty'}</code> }]}
    />
  )
}
