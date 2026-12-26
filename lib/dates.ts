/*
 * A day is always a plain "YYYY-MM-DD" text in the resort's own day (Addis Ababa).
 * Day numbers count from 1 January 1970, so no time zone can move a date.
 */
export const RESORT_TIME_ZONE = 'Africa/Addis_Ababa'
const MS_PER_DAY = 86_400_000

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
] as const
export const ETHIOPIAN_MONTHS = [
  'Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit', 'Megabit', 'Miyazya', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume',
] as const

export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const ms = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value
}

function toNumber(day: string): number {
  if (!isDay(day)) throw new RangeError(`Not a day: ${day}`)
  return Date.parse(`${day}T00:00:00Z`) / MS_PER_DAY
}
const fromNumber = (number: number) => new Date(number * MS_PER_DAY).toISOString().slice(0, 10)

/** Today at the resort, whatever the clock zone of the phone is. */
export function resortToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: RESORT_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export const addDays = (day: string, amount: number) => fromNumber(toNumber(day) + amount)
/** Days from a to b. The same day is 0. */
export const daysBetween = (a: string, b: string) => toNumber(b) - toNumber(a)
/** 0 is Sunday */
export const weekdayIndex = (day: string) => (((toNumber(day) + 4) % 7) + 7) % 7
export const weekdayName = (day: string) => WEEKDAYS[weekdayIndex(day)]!
/** The Monday of the week this day is in. */
export const startOfWeek = (day: string) => addDays(day, -((weekdayIndex(day) + 6) % 7))

export function daysInRange(start: string, end: string): string[] {
  const count = daysBetween(start, end) + 1
  return count > 0 ? Array.from({ length: count }, (_, index) => addDays(start, index)) : []
}

type Style = 'long' | 'medium' | 'short' | 'day'
/**
 * long: Saturday 26 December 2026. medium: Sat 26 Dec 2026. short: 26 Dec. day: Sat 26 Dec.
 */
export function formatDay(day: string, style: Style = 'medium'): string {
  const [year, month, date] = [Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10))]
  const weekday = weekdayName(day)
  const monthName = MONTHS[month - 1]!
  if (style === 'long') return `${weekday} ${date} ${monthName} ${year}`
  if (style === 'medium') return `${weekday.slice(0, 3)} ${date} ${monthName.slice(0, 3)} ${year}`
  if (style === 'day') return `${weekday.slice(0, 3)} ${date} ${monthName.slice(0, 3)}`
  return `${date} ${monthName.slice(0, 3)}`
}

export function formatRange(start: string, end: string): string {
  if (start === end) return formatDay(start)
  const sameYear = start.slice(0, 4) === end.slice(0, 4)
  return `${formatDay(start, sameYear ? 'short' : 'medium')} to ${formatDay(end, sameYear ? 'short' : 'medium')}${sameYear ? ` ${end.slice(0, 4)}` : ''}`
}

/** Messages from the server hold days like 2026-12-26. This makes them readable. */
export const readableDays = (text: string) => text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (day) => (isDay(day) ? formatDay(day, 'day') : day))

/** A time stamp from the server, shown in the resort's own time. */
export function formatTimestamp(at: string): string {
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return 'Unknown time'
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: RESORT_TIME_ZONE, hour: '2-digit', minute: '2-digit' }).format(date)
  return `${formatDay(resortToday(date), 'short')} ${resortToday(date).slice(0, 4)}, ${time}`
}

export type EthiopianDate = { year: number; month: number; day: number }

/*
 * Twelve months have 30 days. Pagume has 5, or 6 at the end of every fourth year (2011, 2015, 2019 ...).
 * The constant is fixed by one known day: 12 September 2023 is 1 Meskerem 2016.
 */
const newYear = (year: number) => -716_367 + 365 * (year - 1) + Math.floor(year / 4)

export function toEthiopian(day: string): EthiopianDate {
  const number = toNumber(day)
  let year = Number(day.slice(0, 4)) - 7
  while (newYear(year) > number) year -= 1
  const dayOfYear = number - newYear(year)
  return { year, month: Math.floor(dayOfYear / 30) + 1, day: (dayOfYear % 30) + 1 }
}

export function fromEthiopian({ year, month, day }: EthiopianDate): string {
  const daysInMonth = month === 13 ? (year % 4 === 3 ? 6 : 5) : 30
  if (month < 1 || month > 13 || day < 1 || day > daysInMonth) throw new RangeError('Not an Ethiopian date')
  return fromNumber(newYear(year) + (month - 1) * 30 + day - 1)
}

/** 17 Tahsas 2019 */
export function formatEthiopian(day: string, withYear = true): string {
  const date = toEthiopian(day)
  return `${date.day} ${ETHIOPIAN_MONTHS[date.month - 1]}${withYear ? ` ${date.year}` : ''}`
}
