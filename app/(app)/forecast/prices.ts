import { ApiError, errorMessage, fieldErrors } from '@/lib/api/client'
import type { PriceRow } from '@/lib/api/types'

export const priceKey = (row: { date: string; room_type: string }) => `${row.date} ${row.room_type}`

export type PriceState =
  | { kind: 'waiting' }
  | { kind: 'approved' }
  /** The manager chose another price, and the suggestion is still the same. */
  | { kind: 'own' }
  /** The suggestion is not the approved price. before is null for prices from before this was saved. */
  | { kind: 'check'; before: number | null }

export function priceState(row: PriceRow): PriceState {
  if (!row.approved) return { kind: 'waiting' }
  if (row.suggested_price === null || row.approved.price === row.suggested_price) return { kind: 'approved' }
  const before = row.approved.suggested_price
  return before === row.suggested_price ? { kind: 'own' } : { kind: 'check', before }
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
