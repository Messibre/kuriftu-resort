import type { MyShift, Notification } from '@/lib/api/types'
import { RESORT_TIME_ZONE, daysBetween, formatRange, resortToday, startOfWeek } from '@/lib/dates'
import { endDay } from '@/lib/shifts'

/** "2027-01-13T21:45" at the resort. Texts in this form sort like times. */
export function resortMinute(time: number): string {
  const date = new Date(time)
  return `${resortToday(date)}T${new Intl.DateTimeFormat('en-GB', { timeZone: RESORT_TIME_ZONE, hour: '2-digit', minute: '2-digit' }).format(date)}`
}

/** A shift counts until it ends, so a night shift is still "now" after midnight. */
export function sortShifts(shifts: MyShift[], now: string) {
  const sorted = [...shifts].sort((a, b) => `${a.date}${a.shift_start}`.localeCompare(`${b.date}${b.shift_start}`))
  const isOver = (shift: MyShift) => `${endDay(shift)}T${shift.shift_end}` <= now
  const ahead = sorted.filter((shift) => !isOver(shift))
  const [next = null, ...later] = ahead
  return { next, isNow: next !== null && `${next.date}T${next.shift_start}` <= now, later, earlier: sorted.filter(isOver).reverse() }
}

export function daysAway(day: string, today: string): string {
  const days = daysBetween(today, day)
  return days < 0 ? 'Started yesterday' : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`
}

export function byWeek(shifts: MyShift[], today: string) {
  const thisWeek = startOfWeek(today)
  const weeks = new Map<string, MyShift[]>()
  for (const shift of shifts) weeks.set(startOfWeek(shift.date), [...(weeks.get(startOfWeek(shift.date)) ?? []), shift])
  return [...weeks].map(([monday, list]) => {
    const away = daysBetween(thisWeek, monday) / 7
    return { monday, title: away === 0 ? 'This week' : away === 1 ? 'Next week' : `Week of ${formatRange(monday, monday).replace(/^Mon /, '')}`, shifts: list }
  })
}

/** Messages about my own shifts that I have not read. */
export const shiftNews = (notifications: Notification[]) =>
  notifications.filter((item) => !item.is_read && item.type === 'schedule_published' && item.related_url === '/my-shifts')

/**
 * The API sends no "changed" mark, but its message names the day. A new shift was published in the same moment as its message.
 */
export function newsMark(shift: MyShift, news: Notification[]): 'New' | 'Changed' | null {
  if (news.some((item) => item.title === 'A shift changed' && item.message.includes(shift.date))) return 'Changed'
  const published = shift.published_at ? Date.parse(shift.published_at) : null
  if (published !== null && news.some((item) => item.title === 'New shifts' && Math.abs(Date.parse(item.created_at) - published) < 60_000)) return 'New'
  return null
}
