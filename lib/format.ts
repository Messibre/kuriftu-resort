/*
 * A missing number is never shown as 0. The caller says what to show:
 * "Not set" when a person must type it, "No data" when it does not exist yet.
 */
type Maybe = number | null | undefined
type Empty = 'Not set' | 'No data' | 'Not enough data yet' | (string & {})

const has = (value: Maybe): value is number => typeof value === 'number' && Number.isFinite(value)

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const oneDecimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const cents = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** ETB 4,500. Cents are shown only when there are some. */
export function money(value: Maybe, currency: string, empty: Empty = 'Not set'): string {
  if (!has(value)) return empty
  const rounded = Math.round(value * 100) / 100
  return `${currency} ${Number.isInteger(rounded) ? whole.format(rounded) : cents.format(rounded)}`
}

export function number(value: Maybe, empty: Empty = 'No data'): string {
  return has(value) ? oneDecimal.format(value) : empty
}

export function rooms(value: Maybe, empty: Empty = 'No data'): string {
  if (!has(value)) return empty
  const rounded = Math.round(value)
  return `${whole.format(rounded)} ${rounded === 1 ? 'room' : 'rooms'}`
}

/** Takes 0 to 100, like the API sends it. */
export function percent(value: Maybe, empty: Empty = 'No data'): string {
  return has(value) ? `${whole.format(value)}%` : empty
}

/** Takes 0 to 1. Only the model metrics use this. */
export const share = (value: Maybe, empty: Empty = 'No data') => percent(has(value) ? value * 100 : null, empty)

export function count(value: number, one: string, many = `${one}s`): string {
  return `${whole.format(value)} ${value === 1 ? one : many}`
}

const DEPARTMENTS: Record<string, string> = {
  housekeeping: 'Housekeeping', front_desk: 'Front desk', f_and_b: 'Food and drinks', maintenance: 'Maintenance',
}
/** Owners may add departments, so unknown names are made readable too. */
export function departmentName(key: string): string {
  const text = key.replaceAll('_', ' ').trim()
  return Object.hasOwn(DEPARTMENTS, key) ? DEPARTMENTS[key]! : text.charAt(0).toUpperCase() + text.slice(1)
}

export const ROLE_NAMES = { owner: 'Owner', manager: 'Manager', staff: 'Staff' } as const
export const DEMAND_NAMES = { low: 'Quiet', medium: 'Normal', high: 'Busy' } as const

export type NumberRules = { label: string; min?: number; max?: number; whole?: boolean; required?: boolean }
export type NumberAnswer = { value: number | null; error?: string }

/** Reads what a person typed in a number field. An empty optional field gives null, never 0. */
export function readNumber(text: string, { label, min, max, whole: onlyWhole, required = true }: NumberRules): NumberAnswer {
  const clean = text.trim().replaceAll(',', '').replaceAll(' ', '')
  if (!clean) return required ? { value: null, error: `Type ${label}.` } : { value: null }
  if (!/^-?\d+(\.\d+)?$/.test(clean)) return { value: null, error: 'Use numbers only.' }
  const value = Number(clean)
  if (onlyWhole && !Number.isInteger(value)) return { value: null, error: 'Use a whole number.' }
  if (min !== undefined && value < min) return { value: null, error: `The lowest number allowed is ${whole.format(min)}.` }
  if (max !== undefined && value > max) return { value: null, error: `The highest number allowed is ${whole.format(max)}.` }
  return { value }
}
