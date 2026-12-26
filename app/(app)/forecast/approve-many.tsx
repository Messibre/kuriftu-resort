'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { useToast } from '@/components/ui/toast'
import { api } from '@/lib/api/client'
import { useChange } from '@/lib/api/hooks'
import type { Ok, PriceRow } from '@/lib/api/types'
import { formatDay } from '@/lib/dates'
import { count, money } from '@/lib/format'
import { oneByOne, priceKey, type RowResult } from './prices'

type Props = { rows: PriceRow[]; currency: string; onApproved: (rows: PriceRow[]) => void; onClose: () => void }

/** The server takes one price at a time, so every row shows its own result. */
export function ApproveMany({ rows, currency, onApproved, onClose }: Props) {
  const done = useToast()
  const [note, setNote] = useState('')
  const [results, setResults] = useState<ReadonlyMap<string, RowResult>>(new Map())
  const run = useChange(
    (list: PriceRow[]) =>
      oneByOne(
        list,
        (row) => api.post<Ok>('/pricing/approve', { date: row.date, room_type: row.room_type, approved_price: row.suggested_price, note }),
        (row, result) => setResults((old) => new Map(old).set(priceKey(row), result)),
      ),
    ['pricing', 'revenue'],
  )
  const open = rows.filter((row) => !results.get(priceKey(row))?.ok)
  const finished = rows.length - open.length
  const failed = !run.isPending && run.isSuccess && open.length > 0

  const start = () =>
    run.mutate(open, {
      onSuccess: (approved) => {
        onApproved(approved)
        if (approved.length < open.length) return
        done(`${count(rows.length, 'price')} approved.`)
        onClose()
      },
    })

  return (
    <Dialog
      open
      onClose={() => { if (!run.isPending) onClose() }}
      title={`Approve ${count(rows.length, 'price')}?`}
      actions={
        <>
          <Button disabled={run.isPending} onClick={onClose}>{failed ? 'Stop here' : 'Cancel'}</Button>
          <Button variant="primary" busy={run.isPending} busyText={`Approved ${finished} of ${rows.length}…`} onClick={start}>
            {failed ? `Try ${count(open.length, 'price')} again` : `Approve ${count(rows.length, 'price')}`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {failed && (
          <Notice tone="error" title={`${finished} approved, ${open.length} not approved`}>
            The approved ones are saved. See below what went wrong with the others.
          </Notice>
        )}
        <p>Each price is approved exactly as suggested.</p>
        <Field label="Note for all of them" optional>
          <Input maxLength={500} value={note} onChange={setNote} readOnly={run.isPending} />
        </Field>
        <ul className="border-t border-line">
          {rows.map((row) => {
            const result = results.get(priceKey(row))
            return (
              <li key={priceKey(row)} className="border-b border-line py-2">
                <div className="flex justify-between gap-4">
                  <span>{formatDay(row.date, 'day')}, {row.room_type}</span>
                  <span className="figures shrink-0 text-right">{money(row.suggested_price, currency)}{result?.ok && <span className="block text-small text-ink-soft">Approved</span>}</span>
                </div>
                {result && !result.ok && <p className="text-small font-semibold text-bad">{result.message}</p>}
              </li>
            )
          })}
        </ul>
      </div>
    </Dialog>
  )
}
