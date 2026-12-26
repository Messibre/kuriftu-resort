'use client'
import { useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/choice'
import { Checkbox } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { Section } from '@/components/ui/page'
import { EmptyState, QueryView } from '@/components/ui/states'
import { useToast } from '@/components/ui/toast'
import { useApprovePrice, usePricing } from '@/lib/api/pricing'
import type { PriceRow, Pricing } from '@/lib/api/types'
import { addDays, formatDay, formatEthiopian, formatRange } from '@/lib/dates'
import { DEMAND_NAMES, count, money, percent } from '@/lib/format'
import { ApproveMany } from './approve-many'
import { ApprovedText, useSuggestionsAtApproval } from './approved-text'
import { MissingSetup } from './missing-setup'
import { byDay, plainWords, priceKey, priceProblem, priceState } from './prices'

type Props = { days: number; lengthControl: ReactNode; isOwner: boolean; onOpenDay: (date: string) => void }

export function PricesTab({ days, lengthControl, isOwner, onOpenDay }: Props) {
  const query = usePricing(days)
  return (
    <>
      <div className="mb-6">{lengthControl}</div>
      <QueryView query={query}>
        {(data) => (
          <>
            <MissingSetup missing={data.missing} isOwner={isOwner} />
            {data.rows.length === 0 ? (
              <EmptyState title="No prices to show yet">Prices show when there is a room type and a forecast.</EmptyState>
            ) : (
              <PriceList data={data} days={days} onOpenDay={onOpenDay} />
            )}
          </>
        )}
      </QueryView>
    </>
  )
}

type Show = 'waiting' | 'check' | 'all'

function PriceList({ data, days, onOpenDay }: { data: Pricing; days: number; onOpenDay: (date: string) => void }) {
  const before = useSuggestionsAtApproval()
  const [show, setShow] = useState<Show>('all')
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set())
  const [approving, setApproving] = useState<PriceRow[] | null>(null)

  const kind = (row: PriceRow) => priceState(row, before.get(priceKey(row))).kind
  const waiting = data.rows.filter((row) => kind(row) === 'waiting')
  const check = data.rows.filter((row) => kind(row) === 'check')
  const rows = { waiting, check, all: data.rows }[show]
  const canChoose = (row: PriceRow) => row.suggested_price !== null && ['waiting', 'check'].includes(kind(row))
  const free = rows.filter(canChoose)
  const picked = free.filter((row) => chosen.has(priceKey(row)))
  const choose = (list: PriceRow[], on: boolean) => {
    const next = new Set(chosen)
    for (const key of list.map(priceKey)) {
      if (on) next.add(key)
      else next.delete(key)
    }
    setChosen(next)
  }
  const last = addDays(data.today, days - 1)

  return (
    <Section title={`Prices, ${formatRange(data.today, last)}`} note="An approved price is kept here. You must also change it in your booking system.">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <SegmentedControl
          label="Which prices"
          value={show}
          onChange={setShow}
          options={[
            { value: 'all', label: `All (${data.rows.length})` },
            { value: 'waiting', label: `To approve (${waiting.length})` },
            { value: 'check', label: `Check (${check.length})` },
          ]}
        />
        {free.length > 0 && (
          <Checkbox label={`Choose all ${free.length} open prices`} checked={picked.length === free.length} onChange={(on) => choose(free, on)} />
        )}
      </div>
      {rows.length === 0 && (
        <EmptyState title={show === 'waiting' ? 'Every price for these days is approved.' : 'No approved price needs another look.'} />
      )}
      <ul className="border-t border-line">
        {byDay(rows).map((day) => {
          const { demand, occupancy_pct, reasons } = day.rows[0]!
          return (
            <li key={day.date} className="grid gap-x-10 gap-y-2 border-b border-line py-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
              <div>
                <h3 className="text-base">
                  <button type="button" aria-haspopup="dialog" className="link min-h-6 text-left max-sm:min-h-11" onClick={() => onOpenDay(day.date)}>
                    {formatDay(day.date)}
                  </button>
                </h3>
                <p className="text-small text-ink-soft">{formatEthiopian(day.date)}</p>
                {demand && occupancy_pct !== null && (
                  <p className="mt-1 text-small">
                    <span className="font-semibold">{DEMAND_NAMES[demand]}</span>, {percent(occupancy_pct)} full expected
                  </p>
                )}
                {/* The first reason only repeats the line above. */}
                {(demand ? reasons.slice(1) : reasons).map((reason) => <p key={reason} className="text-small">{plainWords(reason)}</p>)}
              </div>
              <ul>
                {day.rows.map((row) => (
                  <PriceLine
                    key={row.room_type}
                    row={row}
                    currency={data.currency}
                    before={before.get(priceKey(row))}
                    chosen={canChoose(row) ? chosen.has(priceKey(row)) : null}
                    onChoose={(on) => choose([row], on)}
                  />
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
      {picked.length > 0 && (
        <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink bg-sheet px-4 py-3 md:mx-0 lg:bottom-0">
          <p role="status">{count(picked.length, 'price')} chosen</p>
          <div className="flex gap-3">
            <Button variant="quiet" onClick={() => setChosen(new Set())}>Clear</Button>
            <Button variant="primary" onClick={() => setApproving(picked)}>Approve {count(picked.length, 'price')}</Button>
          </div>
        </div>
      )}
      {approving && (
        <ApproveMany
          rows={approving}
          currency={data.currency}
          onApproved={(list) => choose(list, false)}
          onClose={() => setApproving(null)}
        />
      )}
    </Section>
  )
}

type LineProps = {
  row: PriceRow
  currency: string
  before: number | undefined
  /** null: there is nothing to approve in this row */
  chosen: boolean | null
  onChoose: (on: boolean) => void
}
function PriceLine({ row, currency, before, chosen, onChoose }: LineProps) {
  const approve = useApprovePrice()
  const done = useToast()
  const price = row.suggested_price
  const line = useRef<HTMLLIElement>(null)
  // The button goes away, so the keyboard moves on to the next price. It does not land on a button: a second Enter must approve nothing.
  const saved = (text: string) => {
    done(text)
    if (!line.current?.contains(document.activeElement)) return
    const lines = [...document.querySelectorAll<HTMLElement>('[data-price]')]
    lines[Math.min(lines.indexOf(line.current) + 1, lines.length - 1)]?.focus()
  }
  const what = `${row.room_type}, ${formatDay(row.date, 'day')}`
  return (
    <li ref={line} data-price tabIndex={-1} className="border-b border-line py-2 last:border-0 max-lg:border-t max-lg:last:border-t lg:first:pt-0">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,1fr)_7.5rem_minmax(0,1.5fr)_5rem]">
        <div>
          {chosen === null ? (
            <p className="py-2 pl-8 font-semibold">{row.room_type}</p>
          ) : (
            <Checkbox label={<span className="font-semibold">{row.room_type}<span className="sr-only">, {formatDay(row.date, 'day')}</span></span>} checked={chosen} onChange={onChoose} />
          )}
        </div>
        {price !== null && (
          <p className="max-sm:order-last max-sm:col-span-2 max-sm:pl-8 sm:py-2">
            <span className="figures font-semibold">{money(price, currency)}</span>
            <span className="text-small text-ink-soft max-sm:ml-1.5 sm:block">suggested</span>
          </p>
        )}
        <div className="py-2 max-sm:order-last max-sm:col-span-2 max-sm:pl-8 max-sm:pt-0 sm:col-start-3">
          <ApprovedText row={row} currency={currency} before={before} />
        </div>
        <div className="flex justify-end pt-0.5 max-sm:col-start-2 max-sm:row-start-1 sm:col-start-4">
          {chosen !== null && price !== null && (
            <Button
              size="small"
              busy={approve.isPending}
              aria-label={`Approve ${money(price, currency)} for ${what}`}
              onClick={() => approve.mutate({ date: row.date, room_type: row.room_type, approved_price: price }, { onSuccess: () => saved(`${what}: ${money(price, currency)} approved.`) })}
            >
              Approve
            </Button>
          )}
        </div>
      </div>
      {approve.isError && <div className="my-2"><Notice tone="error" title="Not approved">{priceProblem(approve.error)}</Notice></div>}
    </li>
  )
}
