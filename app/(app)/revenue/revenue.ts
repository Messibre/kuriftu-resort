import type { DateRange, RevenueDay } from '@/lib/api/types'
import { addDays, formatDay, isDay } from '@/lib/dates'
import { rooms } from '@/lib/format'

export type Preset = 'last7' | 'last30' | 'month' | 'next30'

/** Real numbers exist up to yesterday, so "last 7 days" ends there. Today counts the same seven days. */
export function presetRange(preset: Preset, today: string): DateRange {
  if (preset === 'last7') return { start_date: addDays(today, -7), end_date: addDays(today, -1) }
  if (preset === 'last30') return { start_date: addDays(today, -30), end_date: addDays(today, -1) }
  if (preset === 'next30') return { start_date: today, end_date: addDays(today, 29) }
  const first = `${today.slice(0, 8)}01`
  return { start_date: first, end_date: addDays(`${addDays(first, 31).slice(0, 8)}01`, -1) }
}

export const PRESETS: Preset[] = ['last7', 'last30', 'month', 'next30']
export const presetOf = (range: DateRange, today: string) =>
  PRESETS.find((preset) => {
    const other = presetRange(preset, today)
    return other.start_date === range.start_date && other.end_date === range.end_date
  })

export function readRange(start: string | null, end: string | null, today: string): DateRange {
  return isDay(start) && isDay(end) && start <= end ? { start_date: start, end_date: end } : presetRange('last7', today)
}

/** Finished days without a real number, newest first. Today is not over yet, so it is not missing. */
export const missingDays = (days: RevenueDay[], today: string) => days.filter((day) => day.date < today && day.kind !== 'actual').map((day) => day.date).reverse()

/** "8 rooms too high (made 20 Dec)". null when there is nothing to compare. */
export function forecastMiss(day: RevenueDay): string | null {
  if (day.kind !== 'actual' || day.rooms === null || day.forecast_before === null) return null
  const difference = Math.round(day.forecast_before) - Math.round(day.rooms)
  return difference === 0 ? 'Exactly right' : `${rooms(Math.abs(difference))} too ${difference > 0 ? 'high' : 'low'}`
}

export const madeOn = (day: RevenueDay) => (day.forecast_made_on ? `made ${formatDay(day.forecast_made_on, 'short')}` : null)
