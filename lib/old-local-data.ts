import type { ApprovePriceInput, ShiftInput, StaffingOverrideInput } from './api/types'
import { isDay } from './dates'

/*
 * The old website said "saved" but only wrote to this browser. The server never got these changes.
 * People look at each one here, then send it or delete it.
 */
const PRICES = 'pricing-overrides-v1'
const COUNTS = 'staff-overrides-v1'
const SCHEDULE = 'final-schedule-v1:'
const CHAT = /^chatbot-(session-id$|messages)/

type Base = { id: string; key: string; index: number }
export type OldPrice = Base & { kind: 'price'; date: string; price: number; reason: string }
export type OldCount = Base & { kind: 'count'; date: string; department: string; count: number; reason: string }
export type OldShift = Base & {
  kind: 'shift'; date: string; department: string; staffId: number | null; staffName: string; start: string; end: string
}
export type OldUnreadable = Base & { kind: 'unreadable'; raw: string }
export type OldItem = OldPrice | OldCount | OldShift | OldUnreadable

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '')
const isTime = (value: unknown): value is string => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d/.test(value)
/** The old code used f_b. The API uses f_and_b. */
export const fixDepartment = (value: unknown) => (text(value) === 'f_b' ? 'f_and_b' : text(value))

type Row = Record<string, unknown>
function readRow(key: string, index: number, value: unknown): OldItem | null {
  const base = { id: `${key}#${index}`, key, index }
  const unreadable: OldUnreadable = { ...base, kind: 'unreadable', raw: (JSON.stringify(value) ?? '').slice(0, 300) }
  if (typeof value !== 'object' || value === null) return unreadable
  const row = value as Row
  if (!isDay(row.date)) return unreadable
  if (key === PRICES) {
    const price = Number(row.approved_price)
    return row.approved_price != null && Number.isFinite(price) && price > 0
      ? { ...base, kind: 'price', date: row.date, price, reason: text(row.reason) } : unreadable
  }
  const department = fixDepartment(row.department)
  if (key === COUNTS) {
    const count = Number(row.approved_count)
    return row.approved_count != null && Number.isInteger(count) && count >= 0 && department
      ? { ...base, kind: 'count', date: row.date, department, count, reason: text(row.reason) } : unreadable
  }
  // "Off" was stored as a row without times. It is not a shift, so there is nothing to send.
  if (row.shift_key === 'off' || (row.shift_start === null && row.shift_end === null)) return null
  if (!isTime(row.shift_start) || !isTime(row.shift_end)) return unreadable
  const staffId = Number(row.staff_id)
  return {
    ...base, kind: 'shift', date: row.date, department, staffName: text(row.staff_name),
    staffId: text(row.staff_id) && Number.isInteger(staffId) && staffId > 0 ? staffId : null,
    start: row.shift_start.slice(0, 5), end: row.shift_end.slice(0, 5),
  }
}

type Store = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>
const keysOf = (store: Store) => Array.from({ length: store.length }, (_, index) => store.key(index)).filter((key): key is string => key !== null)
const isOldKey = (key: string) => key === PRICES || key === COUNTS || key.startsWith(SCHEDULE)

export function readOldItems(store: Store): OldItem[] {
  return keysOf(store).filter(isOldKey).sort().flatMap((key) => {
    const raw = store.getItem(key) ?? ''
    try {
      const rows: unknown = JSON.parse(raw)
      if (Array.isArray(rows)) {
        return rows.map((row, index) => (row === REMOVED ? null : readRow(key, index, row))).filter((item) => item !== null)
      }
    } catch {
      // Shown as "cannot be read" below.
    }
    return [{ id: `${key}#0`, key, index: 0, kind: 'unreadable' as const, raw: raw.slice(0, 300) }]
  })
}

/** Takes the place of a finished row, so the other rows keep their numbers. */
const REMOVED = 'removed'

/** Deletes one item. The whole key goes when nothing is left in it. */
export function removeOldItem(store: Store, item: Pick<OldItem, 'key' | 'index'>) {
  let rows: unknown
  try {
    rows = JSON.parse(store.getItem(item.key) ?? '')
  } catch {
    rows = null
  }
  if (Array.isArray(rows)) {
    rows[item.index] = REMOVED
    store.setItem(item.key, JSON.stringify(rows))
    if (readOldItems(store).some((other) => other.key === item.key)) return
  }
  store.removeItem(item.key)
}

/** Old chats may hold private questions. They are deleted without asking. */
export function removeOldChats(store: Store) {
  for (const key of keysOf(store)) if (CHAT.test(key)) store.removeItem(key)
}

export const OLD_REASON = 'Sent from the old website'
export const priceToSend = (item: OldPrice, room_type: string): ApprovePriceInput => ({
  date: item.date, room_type, approved_price: item.price, note: (item.reason || OLD_REASON).slice(0, 500),
})
export const countToSend = (item: OldCount): StaffingOverrideInput => ({
  date: item.date, department: item.department, approved_count: item.count, reason: (item.reason || OLD_REASON).slice(0, 500),
})
export const shiftToSend = (item: OldShift, staff_id: number): ShiftInput => ({
  staff_id, date: item.date, shift_start: item.start, shift_end: item.end, ...(item.department ? { department: item.department } : {}),
})
