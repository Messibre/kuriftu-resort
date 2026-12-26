'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/choice'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { DateInput, Field, Input, Select, Textarea } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { Section } from '@/components/ui/page'
import { EmptyState, QueryView } from '@/components/ui/states'
import { Table } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { errorMessage, fieldErrors } from '@/lib/api/client'
import { useAddEvent, useDeleteEvent, useEvents, useHolidays, useUpdateEvent } from '@/lib/api/events'
import type { Demand, ResortEvent } from '@/lib/api/types'
import { addDays, formatDay, formatEthiopian, isDay } from '@/lib/dates'

const IMPACT = { low: 'Few extra guests', medium: 'Some extra guests', high: 'Many extra guests' } as const
const YEAR = 365

export function EventsTab({ today }: { today: string }) {
  const [when, setWhen] = useState<'coming' | 'past'>('coming')
  const range = when === 'coming' ? { start_date: today, end_date: addDays(today, YEAR) } : { start_date: addDays(today, -YEAR), end_date: addDays(today, -1) }
  const events = useEvents(range)
  const holidays = useHolidays({ start_date: today, end_date: addDays(today, YEAR) })
  const [form, setForm] = useState<ResortEvent | 'new' | null>(null)
  const [deleting, setDeleting] = useState<ResortEvent | null>(null)
  const add = <Button variant="primary" onClick={() => setForm('new')}>Add event</Button>

  return (
    <>
      <Section title="Events" note="Weddings, conferences and other things that bring guests." actions={add}>
        <div className="mb-4">
          <SegmentedControl label="Which events" value={when} onChange={setWhen} options={[{ value: 'coming', label: 'Next 12 months' }, { value: 'past', label: 'Past 12 months' }]} />
        </div>
        <QueryView query={events}>
          {({ events: list }) =>
            list.length === 0 ? (
              <EmptyState title={when === 'coming' ? 'No events in the next 12 months' : 'No events in the past 12 months'}>
                Add events you know about. Past events help too: the forecast learns from them.
              </EmptyState>
            ) : (
              <Table
                caption={when === 'coming' ? 'Coming events' : 'Past events'}
                rows={list}
                rowKey={(event) => event.id}
                columns={[
                  { key: 'date', header: 'Day', render: (event) => <DayCell date={event.date} /> },
                  { key: 'name', header: 'Event', render: (event) => <>{event.event_name}{event.description && <span className="block text-small text-ink-soft">{event.description}</span>}</> },
                  { key: 'type', header: 'Kind', render: (event) => event.event_type ?? 'Not set' },
                  { key: 'impact', header: 'Extra guests', render: (event) => (event.expected_impact ? IMPACT[event.expected_impact] : 'Not set') },
                  {
                    key: 'actions', header: 'Change or delete', bare: true, align: 'right',
                    render: (event) => (
                      <span className="flex gap-2 md:justify-end">
                        <Button size="small" aria-label={`Change ${event.event_name}`} onClick={() => setForm(event)}>Change</Button>
                        <Button size="small" variant="quiet" aria-label={`Delete ${event.event_name}`} onClick={() => setDeleting(event)}>Delete</Button>
                      </span>
                    ),
                  },
                ]}
              />
            )
          }
        </QueryView>
        <p className="mt-4 max-w-prose text-small text-ink-soft">
          A new event changes the suggested prices of that day at once. The expected rooms change only when the forecast is made again. If you know
          the number now, open the day and set the rooms yourself.
        </p>
      </Section>
      <Section title="Public holidays, next 12 months" note="These come with the forecast. You do not have to add them.">
        <QueryView query={holidays}>
          {({ holidays: list }) =>
            list.length === 0 ? (
              <EmptyState title="No holidays in this list" />
            ) : (
              <Table
                caption="Public holidays"
                rows={list}
                rowKey={(holiday) => holiday.date + holiday.name}
                columns={[
                  { key: 'date', header: 'Day', render: (holiday) => <DayCell date={holiday.date} /> },
                  { key: 'name', header: 'Holiday', render: (holiday) => holiday.name },
                  { key: 'sure', header: 'Date', render: (holiday) => (holiday.tentative ? 'Tentative. It may move by a day.' : 'Fixed') },
                ]}
              />
            )
          }
        </QueryView>
      </Section>
      {form && <EventForm event={form === 'new' ? null : form} onClose={() => setForm(null)} />}
      {deleting && <DeleteEvent event={deleting} onClose={() => setDeleting(null)} />}
    </>
  )
}

const DayCell = ({ date }: { date: string }) => (
  <>
    {formatDay(date)}
    <span className="block text-small font-normal text-ink-soft">{formatEthiopian(date)}</span>
  </>
)

function EventForm({ event, onClose }: { event: ResortEvent | null; onClose: () => void }) {
  const add = useAddEvent()
  const update = useUpdateEvent()
  const save = event ? update : add
  const done = useToast()
  const [date, setDate] = useState(event?.date ?? '')
  const [name, setName] = useState(event?.event_name ?? '')
  const [type, setType] = useState(event?.event_type ?? '')
  const [impact, setImpact] = useState<string>(event?.expected_impact ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  const errors = { ...fieldErrors(save.error), ...problems }

  const submit = () => {
    const wrong = { date: isDay(date) ? undefined : 'Choose a day.', event_name: name.trim() ? undefined : 'Type a name.' }
    setProblems(wrong)
    if (wrong.date || wrong.event_name || save.isPending) return
    const input = {
      date, event_name: name.trim(), event_type: type.trim() || null, expected_impact: (impact || null) as Demand | null, description: description.trim() || null,
    }
    const onSuccess = () => { done(`${input.event_name} on ${formatDay(date, 'day')} is saved.`); onClose() }
    if (event) update.mutate({ id: event.id, ...input }, { onSuccess })
    else add.mutate(input, { onSuccess })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={event ? 'Change event' : 'Add event'}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="event-form" variant="primary" busy={save.isPending}>Save event</Button>
        </>
      }
    >
      <form id="event-form" noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <Field label="Day" error={errors.date}><DateInput value={date} onChange={setDate} /></Field>
        <Field label="Name" error={errors.event_name}><Input maxLength={120} value={name} onChange={setName} /></Field>
        <Field label="Kind" optional hint="Use the same word for the same kind of event. The forecast learns from it." error={errors.event_type}>
          <Input list="event-kinds" maxLength={60} value={type} onChange={setType} />
        </Field>
        <datalist id="event-kinds">
          {['wedding', 'conference', 'group', 'festival', 'sport'].map((kind) => <option key={kind} value={kind} />)}
        </datalist>
        <Field label="Extra guests" optional error={errors.expected_impact}>
          <Select value={impact} onChange={setImpact} placeholder="Not known" options={Object.entries(IMPACT).map(([value, label]) => ({ value, label }))} />
        </Field>
        <Field label="Details" optional error={errors.description}><Textarea rows={2} maxLength={500} value={description} onChange={setDescription} /></Field>
        {save.isError && <Notice tone="error" title="Not saved">{errorMessage(save.error)}</Notice>}
      </form>
    </Dialog>
  )
}

function DeleteEvent({ event, onClose }: { event: ResortEvent; onClose: () => void }) {
  const remove = useDeleteEvent()
  const done = useToast()
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="Delete this event?"
      confirmText="Delete event"
      busyText="Deleting…"
      danger
      busy={remove.isPending}
      error={remove.error}
      onConfirm={() => remove.mutate(event.id, { onSuccess: () => { done(`${event.event_name} is deleted.`); onClose() } })}
    >
      {event.event_name}, {formatDay(event.date)}. The suggested prices of that day may change.
    </ConfirmDialog>
  )
}
