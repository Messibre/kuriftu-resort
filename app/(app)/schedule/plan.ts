import type { GenerateResult, Schedule, Shift } from '@/lib/api/types'
import { addDays, isDay, startOfWeek } from '@/lib/dates'
import { count } from '@/lib/format'
import { readAvailability, shiftHours, weekdayKey } from '@/lib/shifts'

export type Person = { staff_id: number; name: string; role: string | null; department: string; active: boolean; hours: number; daysOff: string[] }
export type Team = { department: string; people: Person[] }
export type Gap = { date: string; department: string; missing: number; reasons: string[] }
export type Place = { staff_id: number; date: string }

/** The Monday of the week in the address. Anything that is not a day gives this week. */
export const weekFrom = (param: string | null, today: string) => startOfWeek(isDay(param) ? param : today)
export const weekRange = (monday: string) => ({ start_date: monday, end_date: addDays(monday, 6) })

/**
 * Departments with their people. Everyone stands once, in their own department.
 * People who were switched off still show while they have a shift in this week.
 */
export function teams({ staff, shifts, coverage }: Schedule): Team[] {
  const hours = new Map<number, number>()
  for (const shift of shifts) hours.set(shift.staff_id, (hours.get(shift.staff_id) ?? 0) + shiftHours(shift))
  const people = new Map<number, Person>(
    staff.map((person) => [
      person.staff_id,
      { ...person, active: true, hours: hours.get(person.staff_id) ?? 0, daysOff: readAvailability(person.availability).daysOff },
    ]),
  )
  for (const { staff_id, staff_name: name, department } of shifts) {
    if (!people.has(staff_id)) people.set(staff_id, { staff_id, name, role: null, department: department ?? '', active: false, hours: hours.get(staff_id) ?? 0, daysOff: [] })
  }
  const departments = new Set([...coverage.map((item) => item.department), ...[...people.values()].map((person) => person.department)])
  return [...departments].sort().map((department) => ({ department, people: [...people.values()].filter((person) => person.department === department) }))
}

export const isDayOff = (person: Pick<Person, 'daysOff'>, date: string) => person.daysOff.includes(weekdayKey(date))

/** Days and departments with fewer people than needed, with the best reason we know. */
export function gaps(data: Schedule, unfilled: GenerateResult['unfilled']): Gap[] {
  const groups = new Map(teams(data).map((team) => [team.department, team.people.filter((person) => person.active)]))
  return data.coverage.flatMap(({ date, department, needed, assigned }) => {
    if (needed === null || assigned >= needed) return []
    const known = unfilled.filter((item) => item.date === date && item.department === department).map((item) => item.reason)
    return [{ date, department, missing: needed - assigned, reasons: known.length > 0 ? known : [guess(groups.get(department) ?? [], data.shifts, date)] }]
  })
}

/** Only facts from the schedule: who has no shift that day. The planner knows the rest and hours rules. */
function guess(people: Person[], shifts: Shift[], date: string): string {
  if (people.length === 0) return 'No active staff in this department.'
  const working = new Set(shifts.filter((shift) => shift.date === date).map((shift) => shift.staff_id))
  const idle = people.filter((person) => !working.has(person.staff_id))
  if (idle.length === 0) return 'Everyone in this department works that day.'
  const off = idle.filter((person) => isDayOff(person, date)).length
  if (off === idle.length) return `${count(off, 'person has', 'people have')} a day off. Everyone else works.`
  return `${count(idle.length - off, 'person has', 'people have')} no shift that day${off > 0 ? `, ${count(off, 'has', 'have')} a day off` : ''}.`
}

/** What a new draft of these days replaces and what it leaves alone. The API uses the same rule. */
export function draftEffect(shifts: Shift[], start: string) {
  const here = shifts.filter((shift) => shift.date >= start)
  const replaced = here.filter((shift) => shift.status === 'draft' && shift.source !== 'manual').length
  return { replaced, kept: here.length - replaced }
}

export const isAt = (shift: Shift, place: Place) => shift.staff_id === place.staff_id && shift.date === place.date

/** Puts the answer of the server in the list, so the shift does not jump back while the list loads again. */
export const withShift = (data: Schedule, shift: Shift): Schedule => ({
  ...data,
  shifts: [...data.shifts.filter((item) => item.id !== shift.id), ...(shift.date >= data.start_date && shift.date <= data.end_date ? [shift] : [])],
})
