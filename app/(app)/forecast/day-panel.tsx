'use client'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { Field, Input, NumberInput, Textarea } from '@/components/ui/field'
import { SourceLabel } from '@/components/ui/labels'
import { Notice } from '@/components/ui/notice'
import { SaveError } from '@/components/ui/save-error'
import { QueryView } from '@/components/ui/states'
import { useToast } from '@/components/ui/toast'
import { fieldErrors } from '@/lib/api/client'
import { useForecast, useRemoveSetRooms, useSetRooms } from '@/lib/api/forecast'
import { useApprovePrice, usePricing, useWithdrawPrice } from '@/lib/api/pricing'
import type { Forecast, ForecastDay, PriceRow } from '@/lib/api/types'
import { addDays, formatDay, formatEthiopian, formatTimestamp } from '@/lib/dates'
import { DEMAND_NAMES, money, percent, readNumber, rooms } from '@/lib/format'
import { ApprovedText } from './approved-text'
import { MissingSetup } from './missing-setup'
import { plainWords, priceProblem, priceState } from './prices'
import { dayNotes } from './rooms-tab'

type Props = { date: string; today: string; days: number; isOwner: boolean; onMove: (date: string) => void; onClose: () => void }

/** Everything about one day: how full, what to charge, and the two decisions. */
export function DayPanel({ date, today, days, isOwner, onMove, onClose }: Props) {
  const forecast = useForecast(days)
  const pricing = usePricing(days)
  return (
    <Dialog
      open
      onClose={onClose}
      place="side"
      title={formatDay(date)}
      actions={
        <div className="flex w-full justify-between gap-3">
          <Button icon={<ChevronLeft aria-hidden className="size-4" />} disabled={date <= today} onClick={() => onMove(addDays(date, -1))}>
            Day before
          </Button>
          <Button onClick={() => onMove(addDays(date, 1))}>
            Day after <ChevronRight aria-hidden className="size-4" />
          </Button>
        </div>
      }
    >
      <p className="mb-4 text-ink-soft">{formatEthiopian(date)}</p>
      <QueryView query={forecast}>
        {(data) => {
          const day = data.days.find((item) => item.date === date)
          if (day) return <Rooms key={date} day={day} data={data} />
          return forecast.isPlaceholderData ? <p>Loading this day…</p> : <Notice>There is no forecast for this day.</Notice>
        }}
      </QueryView>
      <h3 className="mb-3 mt-8 border-t-2 border-ink pt-3 text-section">Prices</h3>
      <QueryView query={pricing}>
        {({ rows, currency, missing, room_types }) => {
          const prices = rows.filter((row) => row.date === date)
          if (room_types.length === 0) return <MissingSetup missing={missing.filter((item) => item.key === 'pricing_rules')} isOwner={isOwner} />
          if (prices.length === 0) return <p>{pricing.isPlaceholderData ? 'Loading the prices…' : 'Prices show when there is a forecast for this day.'}</p>
          return <Prices key={date} rows={prices} currency={currency} />
        }}
      </QueryView>
    </Dialog>
  )
}

function Rooms({ day, data }: { day: ForecastDay; data: Forecast }) {
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const remove = useRemoveSetRooms()
  const done = useToast()
  const { low, peak } = data.thresholds
  const figure = useRef<HTMLParagraphElement>(null)
  const finish = () => figure.current?.focus()
  const meaning = day.demand && { low: `below ${low}% of rooms`, medium: `from ${low}% to below ${peak}% of rooms`, high: `${peak}% of rooms or more` }[day.demand]
  const notes = dayNotes(day)
  return (
    <>
      <p ref={figure} tabIndex={-1} className="flex flex-wrap items-baseline gap-x-3">
        <span className="figures text-figure font-semibold">{rooms(day.rooms)}</span>
        {day.occupancy_pct !== null && <span className="figures text-section">{percent(day.occupancy_pct)} full</span>}
      </p>
      <p className="mt-1.5">
        <SourceLabel source={day.source} date={day.date} />
      </p>
      {day.demand && (
        <p className="mt-2">
          <span className="font-semibold">{DEMAND_NAMES[day.demand]} day:</span> {meaning}.
        </p>
      )}
      {day.lower !== null && day.upper !== null && <p className="mt-1">Likely between {Math.round(day.lower)} and {rooms(day.upper)}.</p>}
      {day.override && (
        <p className="mt-2 border-l-4 border-lake pl-3">
          “{day.override.reason}”
          <span className="block text-small text-ink-soft">
            {day.override.by ?? 'Unknown person'}, {formatTimestamp(day.override.at)}. The forecast says {rooms(day.model_rooms)}.
          </span>
        </p>
      )}
      {notes.length > 0 && (
        <ul className="mt-3">
          {notes.map((note) => <li key={note} className="font-semibold">{note}</li>)}
        </ul>
      )}
      {editing ? (
        <RoomsForm day={day} totalRooms={data.total_rooms} onClose={() => { finish(); setEditing(false) }} />
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => setEditing(true)}>{day.override ? 'Change your number' : 'Set the rooms yourself'}</Button>
          {day.override && <Button variant="quiet" onClick={() => setRemoving(true)}>Use the forecast again</Button>}
        </div>
      )}
      <ConfirmDialog
        open={removing}
        onClose={() => { setRemoving(false); remove.reset() }}
        title="Use the forecast again?"
        confirmText="Remove the manual number"
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate(day.date, { onSuccess: () => { setRemoving(false); done(`${formatDay(day.date, 'day')} uses the forecast again.`) } })}
      >
        For {formatDay(day.date)} the number goes from {rooms(day.rooms)} to {rooms(day.model_rooms)}. Suggested prices and team sizes change with it.
      </ConfirmDialog>
    </>
  )
}

function RoomsForm({ day, totalRooms, onClose }: { day: ForecastDay; totalRooms: number | null; onClose: () => void }) {
  const save = useSetRooms()
  const done = useToast()
  const [number, setNumber] = useState(day.override ? String(day.override.rooms) : '')
  const [reason, setReason] = useState(day.override?.reason ?? '')
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  const errors = fieldErrors(save.error, problems)
  return (
    <form
      noValidate
      className="mt-4 space-y-4 rounded bg-sand p-4"
      onSubmit={(event) => {
        event.preventDefault()
        const answer = readNumber(number, { label: 'the number of rooms', min: 0, max: totalRooms ?? 5000, whole: true })
        const missing = reason.trim() ? undefined : 'Write why, so other people understand it.'
        setProblems({ rooms: answer.error, reason: missing })
        if (answer.value === null || missing || save.isPending) return
        save.mutate({ date: day.date, rooms: answer.value, reason }, {
          onSuccess: () => { done(`${formatDay(day.date, 'day')} is set to ${rooms(answer.value)}.`); onClose() },
        })
      }}
    >
      <Field label="Rooms you expect" hint={`Your number is final. The forecast says ${rooms(day.model_rooms)}.`} error={errors.rooms}>
        {/* The person just asked for this form, so the keyboard starts here. */}
        {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
        <NumberInput autoFocus whole value={number} onChange={setNumber} unit={totalRooms === null ? 'rooms' : `of ${rooms(totalRooms)}`} />
      </Field>
      <Field label="Why" error={errors.reason}>
        <Textarea rows={2} maxLength={500} value={reason} onChange={setReason} placeholder="For example: a group of 20 rooms is confirmed" />
      </Field>
      {save.isError && <SaveError error={save.error} text={errors.date} />}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="primary" busy={save.isPending}>Save the number</Button>
        <Button variant="quiet" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  )
}

function Prices({ rows, currency }: { rows: PriceRow[]; currency: string }) {
  const reasons = [...new Set(rows.flatMap((row) => row.reasons))]
  return (
    <>
      <p className="font-semibold">Why these prices are suggested</p>
      <ul className="mt-1 list-disc pl-5">
        {reasons.map((reason) => <li key={reason}>{plainWords(reason)}</li>)}
      </ul>
      <p className="mt-2 text-small text-ink-soft">An approved price is kept here. You must also change it in your booking system.</p>
      {rows.map((row) => <Price key={row.room_type} row={row} currency={currency} />)}
    </>
  )
}

function Price({ row, currency }: { row: PriceRow; currency: string }) {
  const [editing, setEditing] = useState(false)
  const approve = useApprovePrice()
  const withdraw = useWithdrawPrice()
  const done = useToast()
  const suggestion = row.suggested_price
  const same = row.approved?.price === suggestion
  const title = useRef<HTMLHeadingElement>(null)
  const mustCheck = priceState(row).kind === 'check'
  const send = (price: number, note?: string) =>
    approve.mutate({ date: row.date, room_type: row.room_type, approved_price: price, note }, { onSuccess: () => saved(price) })
  const saved = (price: number) => {
    title.current?.focus()
    done(`${row.room_type}: ${money(price, currency)} approved for ${formatDay(row.date, 'day')}.`)
  }
  return (
    <div className="mt-5 border-t border-line pt-4">
      <h4 ref={title} tabIndex={-1} className="font-semibold">{row.room_type}</h4>
      {suggestion !== null && (
        <>
          <p>
            Suggested price <span className="figures text-section font-semibold">{money(suggestion, currency)}</span>
          </p>
          <p className="figures text-small text-ink-soft">
            Base price {money(row.base_rate, currency)}
            {row.steps.map((step) => ` × ${step.multiplier} (${plainWords(step.label).toLowerCase()})`).join('')}
          </p>
        </>
      )}
      {row.approved && <div className="mt-2"><ApprovedText row={row} currency={currency} full /></div>}
      {editing ? (
        <PriceForm row={row} currency={currency} onClose={() => setEditing(false)} onSaved={saved} />
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-3">
            {suggestion !== null && !same && (
              <Button variant={row.approved ? 'secondary' : 'primary'} busy={approve.isPending} onClick={() => send(suggestion)}>
                {row.approved ? 'Approve the suggestion' : 'Approve'} {money(suggestion, currency)}
              </Button>
            )}
            {mustCheck && row.approved && <Button disabled={approve.isPending} onClick={() => row.approved && send(row.approved.price, row.approved.note ?? undefined)}>Keep {money(row.approved.price, currency)}</Button>}
            <Button onClick={() => { approve.reset(); setEditing(true) }}>{row.approved ? 'Change the price' : 'Set another price'}</Button>
            {row.approved && (
              <Button
                variant="quiet"
                busy={withdraw.isPending}
                onClick={() => withdraw.mutate(row, { onSuccess: () => { title.current?.focus(); done(`${row.room_type}: no approved price for ${formatDay(row.date, 'day')} now.`) } })}
              >
                Withdraw the approval
              </Button>
            )}
          </div>
          {approve.isError && <div className="mt-3"><SaveError error={approve.error} title="Not approved" text={priceProblem(approve.error)} /></div>}
          {withdraw.isError && <div className="mt-3"><SaveError error={withdraw.error} title="Not withdrawn" text={priceProblem(withdraw.error)} /></div>}
        </>
      )}
    </div>
  )
}

function PriceForm({ row, currency, onClose, onSaved }: { row: PriceRow; currency: string; onClose: () => void; onSaved: (price: number) => void }) {
  const approve = useApprovePrice()
  const [price, setPrice] = useState(row.approved ? String(row.approved.price) : '')
  const [note, setNote] = useState(row.approved?.note ?? '')
  const [problem, setProblem] = useState<string>()
  const errors: Record<string, string | undefined> = fieldErrors(approve.error, { approved_price: problem })
  return (
    <form
      noValidate
      className="mt-3 space-y-4 rounded bg-sand p-4"
      onSubmit={(event) => {
        event.preventDefault()
        const answer = readNumber(price, { label: 'the price', min: 1, max: 10_000_000 })
        setProblem(answer.error)
        const value = answer.value
        if (value === null || approve.isPending) return
        approve.mutate({ date: row.date, room_type: row.room_type, approved_price: value, note }, { onSuccess: () => { onSaved(value); onClose() } })
      }}
    >
      <Field label={`Price for ${row.room_type}`} error={errors.approved_price}>
        {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
        <NumberInput autoFocus value={price} onChange={setPrice} unit={`${currency} a night`} />
      </Field>
      <Field label="Note" optional error={errors.note}>
        <Input maxLength={500} value={note} onChange={setNote} />
      </Field>
      {approve.isError && <SaveError error={approve.error} title="Not approved" text={errors.date ?? errors.room_type} />}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="primary" busy={approve.isPending}>Approve this price</Button>
        <Button variant="quiet" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  )
}
