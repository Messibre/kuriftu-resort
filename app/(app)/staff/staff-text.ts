import type { Availability, Staff } from '@/lib/api/types'
import { SHIFT_NAMES, SHIFT_TIMES, WEEK, readAvailability, type CleanAvailability } from '@/lib/shifts'

/** "Not on Sunday. Morning and evening only. At most 40 hours." */
export function availabilityText(value: unknown): string {
  const { daysOff, shifts, maxHours } = readAvailability(value)
  const days = WEEK.filter(({ key }) => daysOff.includes(key)).map(({ label }) => label)
  const names = shifts.map((name) => SHIFT_TIMES[name].label)
  const and = (words: string[]) => words.join(', ').replace(/, ([^,]*)$/, ' and $1')
  const parts = [
    days.length > 0 && `Not on ${and(days)}.`,
    names.length > 0 && names.length < SHIFT_NAMES.length && `${and(names.map((name, index) => (index === 0 ? name : name.toLowerCase())))} only.`,
    maxHours !== null && `At most ${maxHours} hours.`,
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' ') : 'Any day, any shift'
}

/** All or no shifts ticked both mean "any shift", like in the planner. */
export function toAvailability({ daysOff, shifts, maxHours }: CleanAvailability): Availability {
  return {
    days_off: daysOff,
    shifts: shifts.length === SHIFT_NAMES.length ? [] : shifts,
    ...(maxHours === null ? {} : { max_hours_week: maxHours }),
  }
}

export type StaffFilter = { text: string; department: string; active: boolean }
export function filterStaff(staff: Staff[], { text, department, active }: StaffFilter): Staff[] {
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return staff.filter((person) => {
    const all = `${person.name} ${person.role ?? ''} ${person.email ?? ''}`.toLowerCase()
    return person.is_active === active && (!department || person.department === department) && words.every((word) => all.includes(word))
  })
}
