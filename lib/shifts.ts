import type { Shift, ShiftName, Weekday } from './api/types'
import { addDays, weekdayIndex } from './dates'

export const SHIFT_TIMES: Record<ShiftName, { label: string; start: string; end: string }> = {
  morning: { label: 'Morning', start: '08:00', end: '16:00' },
  evening: { label: 'Evening', start: '14:00', end: '22:00' },
  night: { label: 'Night', start: '22:00', end: '06:00' },
}
export const SHIFT_NAMES = Object.keys(SHIFT_TIMES) as ShiftName[]

/** Monday first, with the short names the API uses. */
export const WEEK: { key: Weekday; label: string }[] = [
  { key: 'mon', label: 'Monday' }, { key: 'tue', label: 'Tuesday' }, { key: 'wed', label: 'Wednesday' }, { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' }, { key: 'sat', label: 'Saturday' }, { key: 'sun', label: 'Sunday' },
]
export const weekdayKey = (day: string): Weekday => WEEK[(weekdayIndex(day) + 6) % 7]!.key

type Times = Pick<Shift, 'date' | 'shift_start' | 'shift_end'>

/** A shift belongs to the day it starts. A night shift ends on the day after. */
export const endsNextDay = ({ shift_start, shift_end }: Omit<Times, 'date'>) => shift_end <= shift_start
export const endDay = (shift: Times) => (endsNextDay(shift) ? addDays(shift.date, 1) : shift.date)

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
export const shiftHours = (shift: Omit<Times, 'date'>) =>
  (minutes(shift.shift_end) - minutes(shift.shift_start) + (endsNextDay(shift) ? 1440 : 0)) / 60

export const shiftNameOf = ({ shift_start, shift_end }: Omit<Times, 'date'>) =>
  SHIFT_NAMES.find((name) => SHIFT_TIMES[name].start === shift_start && SHIFT_TIMES[name].end === shift_end) ?? null

export type CleanAvailability = { daysOff: Weekday[]; shifts: ShiftName[]; maxHours: number | null }
/** Old records may hold anything here, so only known values are used. Empty shifts means every shift. */
export function readAvailability(value: unknown): CleanAvailability {
  const data = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  const list = (item: unknown) => (Array.isArray(item) ? item.map((entry) => String(entry).toLowerCase()) : [])
  const off = new Set(list(data.days_off).map((day) => day.slice(0, 3)))
  const shifts = new Set(list(data.shifts))
  return {
    daysOff: WEEK.filter(({ key }) => off.has(key)).map(({ key }) => key),
    shifts: SHIFT_NAMES.filter((name) => shifts.has(name)),
    maxHours: typeof data.max_hours_week === 'number' ? data.max_hours_week : null,
  }
}
