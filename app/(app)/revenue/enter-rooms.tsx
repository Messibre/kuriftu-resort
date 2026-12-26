'use client'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, NumberInput } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { Section } from '@/components/ui/page'
import { useToast } from '@/components/ui/toast'
import { errorMessage, fieldErrors } from '@/lib/api/client'
import { useSaveOccupancy } from '@/lib/api/revenue'
import type { RevenueDay } from '@/lib/api/types'
import { formatDay, formatEthiopian } from '@/lib/dates'
import { count, money, readNumber, rooms } from '@/lib/format'

type Common = { totalRooms: number | null; currency: string }

/** The two fields for one finished day, used in the list of missing days and in the dialog. */
function useRoomsForm(date: string, totalRooms: number | null, first?: RevenueDay) {
  const save = useSaveOccupancy()
  const done = useToast()
  const actual = first?.kind === 'actual' ? first : undefined
  const [sold, setSold] = useState(actual?.rooms != null ? String(actual.rooms) : '')
  const [rate, setRate] = useState(actual?.average_rate != null ? String(actual.average_rate) : '')
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  const submit = (onSaved: () => void) => {
    const roomsSold = readNumber(sold, { label: 'the rooms sold', min: 0, max: totalRooms ?? 5000, whole: true })
    const average = readNumber(rate, { label: 'the average rate', min: 0, max: 10_000_000, required: false })
    setProblems({ rooms_sold: roomsSold.error, average_rate: average.error })
    if (roomsSold.value === null || average.error || save.isPending) return
    save.mutate({ date, rooms_sold: roomsSold.value, average_rate: average.value }, {
      onSuccess: () => { done(`${rooms(roomsSold.value)} saved for ${formatDay(date, 'day')}.`); onSaved() },
    })
  }
  const errors: Record<string, string | undefined> = { ...fieldErrors(save.error), ...problems }
  return { sold, setSold, rate, setRate, errors, save, submit }
}

const FIRST = 7

export function MissingRooms({ days, ...common }: Common & { days: string[] }) {
  const [all, setAll] = useState(false)
  const heading = useRef<HTMLParagraphElement>(null)
  return (
    <Section id="rooms-sold" title="Rooms sold" note="The real number after each night. The forecast learns from it. The rate is the average price of a sold room.">
      <p ref={heading} tabIndex={-1} className={days.length > 0 ? 'mb-1 font-semibold text-warn' : undefined}>
        {days.length === 0 ? 'Every finished day in these dates has a real number.' : `${count(days.length, 'day is', 'days are')} missing${days.length > 1 ? ', newest first' : ''}.`}
      </p>
      <ul>
        {(all ? days : days.slice(0, FIRST)).map((date) => <MissingDay key={date} date={date} onSaved={() => heading.current?.focus()} {...common} />)}
      </ul>
      {!all && days.length > FIRST && <div className="mt-4"><Button onClick={() => setAll(true)}>Show all {days.length} missing days</Button></div>}
    </Section>
  )
}

function MissingDay({ date, totalRooms, currency, onSaved }: Common & { date: string; onSaved: () => void }) {
  const form = useRoomsForm(date, totalRooms)
  const row = useRef<HTMLLIElement>(null)
  // The row goes away after saving. The keyboard moves to the next day, unless the person already went on.
  const next = () => {
    if (!row.current?.contains(document.activeElement)) return
    const input = (row.current.nextElementSibling ?? row.current.previousElementSibling)?.querySelector('input')
    if (input) input.focus()
    else onSaved()
  }
  return (
    <li ref={row} className="border-b border-line py-4">
      <form
        noValidate
        aria-label={`Rooms sold on ${formatDay(date)}`}
        className="grid grid-cols-2 items-start gap-x-4 gap-y-3 md:grid-cols-[11rem_9rem_minmax(0,16rem)_auto]"
        onSubmit={(event) => { event.preventDefault(); form.submit(next) }}
      >
        <p className="max-md:col-span-2 md:pt-7">
          <span className="block font-semibold">{formatDay(date)}</span>
          <span className="text-small text-ink-soft">{formatEthiopian(date)}</span>
        </p>
        <Field label="Rooms sold" error={form.errors.rooms_sold}><NumberInput whole value={form.sold} onChange={form.setSold} /></Field>
        <Field label={`Rate, ${currency}`} optional error={form.errors.average_rate}><NumberInput value={form.rate} onChange={form.setRate} /></Field>
        <div className="max-md:col-span-2 md:pt-7">
          <Button type="submit" busy={form.save.isPending} aria-label={form.save.isPending ? undefined : `Save ${formatDay(date, 'day')}`}>Save</Button>
        </div>
      </form>
      {form.save.isError && <div className="mt-3"><Notice tone="error" title="Not saved">{form.errors.date ?? errorMessage(form.save.error)}</Notice></div>}
    </li>
  )
}

export function EditRooms({ day, totalRooms, currency, onClose }: Common & { day: RevenueDay; onClose: () => void }) {
  const form = useRoomsForm(day.date, totalRooms, day)
  const isActual = day.kind === 'actual'
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Rooms sold, ${formatDay(day.date)}`}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="rooms-form" variant="primary" busy={form.save.isPending}>Save real numbers</Button>
        </>
      }
    >
      <form id="rooms-form" noValidate className="space-y-4" onSubmit={(event) => { event.preventDefault(); form.submit(onClose) }}>
        {isActual && <p>Now saved: {rooms(day.rooms)}, average rate {money(day.average_rate, currency, 'not entered')}.</p>}
        <Field label="Rooms sold" error={form.errors.rooms_sold}>
          <NumberInput whole value={form.sold} onChange={form.setSold} unit={totalRooms === null ? undefined : `of ${rooms(totalRooms)}`} />
        </Field>
        <Field label="Average rate" optional hint="Room revenue of the night divided by the rooms sold." error={form.errors.average_rate}>
          <NumberInput value={form.rate} onChange={form.setRate} unit={`${currency} a night`} />
        </Field>
        {form.save.isError && <Notice tone="error" title="Not saved">{form.errors.date ?? errorMessage(form.save.error)}</Notice>}
      </form>
    </Dialog>
  )
}
