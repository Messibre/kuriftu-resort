import { ApiError, errorMessage, fieldErrors } from '@/lib/api/client'
import type { AuditEntry, PriceRow } from '@/lib/api/types'

export const priceKey = (row: { date: string; room_type: string }) => `${row.date} ${row.room_type}`

const object = (value: unknown) => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {})

/** The suggestion that was saved with each approval. Only the change log knows it. Newest entries come first. */
export function suggestionsAtApproval(entries: AuditEntry[]): Map<string, number> {
  const found = new Map<string, number>()
  for (const { details } of entries) {
    const changed = object(object(details.changed).suggested_price).to
    const price = changed ?? object(details.values).suggested_price
    const key = priceKey({ date: String(details.date), room_type: String(details.name) })
    if (typeof price === 'number' && !found.has(key)) found.set(key, price)
  }
  return found
}

export type PriceState =
  | { kind: 'waiting' }
  | { kind: 'approved' }
  /** The manager chose another price, and the suggestion is still the same. */
  | { kind: 'own' }
  /** The suggestion is not the approved price. before is null when nobody knows what it was. */
  | { kind: 'check'; before: number | null }

export function priceState(row: PriceRow, before: number | undefined): PriceState {
  if (!row.approved) return { kind: 'waiting' }
  if (row.suggested_price === null || row.approved.price === row.suggested_price) return { kind: 'approved' }
  if (before === row.suggested_price) return { kind: 'own' }
  return { kind: 'check', before: before ?? null }
}

/** The API says "High demand". The rest of the website says "Busy". */
export const plainWords = (text: string) => text.replace('High demand', 'Busy day').replace('Medium demand', 'Normal day').replace('Low demand', 'Quiet day')

export function byDay(rows: PriceRow[]): { date: string; rows: PriceRow[] }[] {
  const days = new Map<string, PriceRow[]>()
  for (const row of rows) days.set(row.date, [...(days.get(row.date) ?? []), row])
  return [...days].map(([date, list]) => ({ date, rows: list }))
}

/** "Please check the marked fields" does not help where there are no fields. */
export const priceProblem = (error: unknown) => Object.values(fieldErrors(error))[0] ?? errorMessage(error)

export type RowResult = { ok: true } | { ok: false; message: string }

/**
 * Sends one row after the other and gives back the rows that were saved. When the server stops answering,
 * the rest is not tried, because every try could take more than a minute.
 */
export async function oneByOne<Row>(rows: Row[], send: (row: Row) => Promise<unknown>, onResult: (row: Row, result: RowResult) => void): Promise<Row[]> {
  const saved: Row[] = []
  let stopped = false
  for (const row of rows) {
    if (stopped) {
      onResult(row, { ok: false, message: 'Not tried, because the server did not answer.' })
      continue
    }
    try {
      await send(row)
      saved.push(row)
      onResult(row, { ok: true })
    } catch (error) {
      onResult(row, { ok: false, message: priceProblem(error) })
      stopped = error instanceof ApiError && ['service_down', 'not_logged_in', 'too_many_requests'].includes(error.code)
    }
  }
  return saved
}
