'use client'
import { StatusText } from '@/components/ui/labels'
import type { PriceRow } from '@/lib/api/types'
import { formatTimestamp } from '@/lib/dates'
import { money } from '@/lib/format'
import { priceState } from './prices'

export function ApprovedText({ row, currency, full = false }: { row: PriceRow; currency: string; full?: boolean }) {
  const state = priceState(row)
  if (!row.approved) return <StatusText status="neutral">Not approved yet</StatusText>
  const { price, by, at, note } = row.approved
  return (
    <div>
      <StatusText status="ok">
        <span className="figures">Approved {money(price, currency)}</span>
      </StatusText>
      <p className="text-small text-ink-soft">
        {by ?? 'Unknown person'}, {formatTimestamp(at)}
      </p>
      {note && <p className="text-small">“{note}”</p>}
      {state.kind === 'own' && full && <p className="text-small">This is your own price. The suggestion has not changed since.</p>}
      {state.kind === 'check' && (
        <p className="mt-1 text-small font-semibold text-warn">
          {state.before === null
            ? `Check this price: the suggestion is now ${money(row.suggested_price, currency)}.`
            : `Check this price: the suggestion changed from ${money(state.before, currency)} to ${money(row.suggested_price, currency)} after the approval.`}
        </p>
      )}
    </div>
  )
}
