import type { DateRange, Promotion } from '@/lib/api/types'
import { addDays, daysBetween } from '@/lib/dates'
import { count } from '@/lib/format'

export type PromotionState = 'running' | 'coming' | 'off' | 'finished'

export function promotionState({ start_date, end_date, is_active }: Pick<Promotion, 'start_date' | 'end_date' | 'is_active'>, today: string): PromotionState {
  if (end_date < today) return 'finished'
  if (!is_active) return 'off'
  return start_date > today ? 'coming' : 'running'
}

/** "Last day is today", "2 days left after today", "Starts in 3 days". Nothing for old or switched off ones. */
export function timeLeft(promotion: Promotion, today: string): string | null {
  const state = promotionState(promotion, today)
  if (state === 'coming') {
    const days = daysBetween(today, promotion.start_date)
    return days === 1 ? 'Starts tomorrow' : `Starts in ${days} days`
  }
  if (state !== 'running') return null
  const days = daysBetween(today, promotion.end_date)
  return days === 0 ? 'Last day is today' : `${count(days, 'day')} left after today`
}

const MOST_DAYS = 400
/** All promotions when they fit into one file, else the newest part of them. */
export function exportRange(promotions: Promotion[], today: string): DateRange {
  const start = promotions.map((item) => item.start_date).reduce((a, b) => (a < b ? a : b), today)
  const end = promotions.map((item) => item.end_date).reduce((a, b) => (a > b ? a : b), today)
  const earliest = addDays(end, 1 - MOST_DAYS)
  return { start_date: start < earliest ? earliest : start, end_date: end }
}
