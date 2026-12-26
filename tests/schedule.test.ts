import { describe, expect, it } from 'vitest'
import { draftEffect, gaps, teams, weekFrom, withShift } from '@/app/(app)/schedule/plan'
import { byWeek, daysAway, newsMark, resortMinute, sortShifts } from '@/app/(app)/my-shifts/when'
import { availabilityText, filterStaff, toAvailability } from '@/app/(app)/staff/staff-text'
import type { MyShift, Notification, Schedule, Shift, Staff } from '@/lib/api/types'
import { endDay, readAvailability, shiftHours, shiftNameOf, weekdayKey } from '@/lib/shifts'

const shift = (more: Partial<Shift>): Shift => ({
  id: 1, staff_id: 1, staff_name: 'Hana', department: 'front_desk', date: '2027-01-13', shift_start: '08:00', shift_end: '16:00', status: 'draft', source: 'generated', staff_active: true, ...more,
})
const week = (more: Partial<Schedule>): Schedule => ({
  start_date: '2027-01-11', end_date: '2027-01-17', missing: [], shifts: [], staff: [], coverage: [], draft_count: 0, published_count: 0, email: { enabled: false, message: '' }, ...more,
})
const person = (staff_id: number, name: string, days_off: string[] = []) => ({ staff_id, name, department: 'front_desk', role: null, availability: { days_off } as never })

describe('shift times', () => {
  it('ends a night shift on the next day', () => {
    const night = { date: '2027-01-31', shift_start: '22:00', shift_end: '06:00' }
    expect([endDay(night), shiftHours(night), shiftNameOf(night)]).toEqual(['2027-02-01', 8, 'night'])
    expect(shiftHours({ shift_start: '08:30', shift_end: '16:00' })).toBe(7.5)
  })
  it('knows the weekday', () => expect([weekdayKey('2027-01-11'), weekdayKey('2027-01-17')]).toEqual(['mon', 'sun']))
  it('reads old or broken availability', () => {
    for (const value of [null, 'mornings', [], { days_off: 'sun', shifts: 3 }]) expect(readAvailability(value)).toEqual({ daysOff: [], shifts: [], maxHours: null })
    expect(readAvailability({ days_off: ['Sunday', 'mon'], shifts: ['night', 'x'], max_hours_week: null })).toEqual({ daysOff: ['mon', 'sun'], shifts: ['night'], maxHours: null })
  })
})

describe('schedule week', () => {
  it('starts on Monday and ignores a bad address', () => {
    expect(weekFrom('2027-01-17', '2026-12-26')).toBe('2027-01-11')
    for (const bad of [null, '', '2027-02-31', 'x']) expect(weekFrom(bad, '2026-12-26')).toBe('2026-12-21')
  })
  it('keeps people who were switched off while they have a shift', () => {
    const data = week({ staff: [person(1, 'Hana')], shifts: [shift({}), shift({ id: 2, staff_id: 9, staff_name: 'Old' })] })
    expect(teams(data)[0]!.people.map((item) => [item.name, item.active, item.hours])).toEqual([['Hana', true, 8], ['Old', false, 8]])
  })
  it('counts what is missing and says why', () => {
    const data = week({
      staff: [person(1, 'Hana'), person(2, 'Dawit', ['wed']), person(3, 'Sara')],
      shifts: [shift({})],
      coverage: [
        { date: '2027-01-13', department: 'front_desk', needed: 3, assigned: 1 },
        { date: '2027-01-13', department: 'spa', needed: 1, assigned: 0 },
        { date: '2027-01-14', department: 'front_desk', needed: null, assigned: 0 },
        { date: '2027-01-15', department: 'front_desk', needed: 1, assigned: 2 },
      ],
    })
    expect(gaps(data, []).map((gap) => [gap.department, gap.missing, gap.reasons[0]])).toEqual([
      ['front_desk', 2, '1 person has no shift that day, 1 has a day off.'],
      ['spa', 1, 'No active staff in this department.'],
    ])
    expect(gaps(data, [{ date: '2027-01-13', department: 'front_desk', missing: 2, reason: 'No receptionist is free.' }])[0]!.reasons).toEqual(['No receptionist is free.'])
  })
  it('says what a new draft replaces', () => {
    const shifts = [shift({}), shift({ source: 'legacy' }), shift({ source: 'manual' }), shift({ status: 'published' }), shift({ date: '2027-01-11' })]
    expect(draftEffect(shifts, '2027-01-12')).toEqual({ replaced: 2, kept: 2 })
  })
  it('takes a shift out of the week when it moved to another week', () => {
    const data = week({ shifts: [shift({})] })
    expect(withShift(data, shift({ date: '2027-01-14' })).shifts.map((item) => item.date)).toEqual(['2027-01-14'])
    expect(withShift(data, shift({ date: '2027-01-18' })).shifts).toEqual([])
  })
})

describe('my shifts', () => {
  const mine = (id: number, date: string, shift_start: string, shift_end: string, published_at: string | null = null, changed_at: string | null = null): MyShift => ({ id, date, shift_start, shift_end, published_at, changed_at, department: 'front_desk' })
  const all = [mine(3, '2027-01-15', '08:00', '16:00'), mine(1, '2027-01-12', '08:00', '16:00'), mine(2, '2027-01-13', '22:00', '06:00')]

  it('uses the clock of the resort', () => expect(resortMinute(Date.parse('2027-01-13T21:30:00Z'))).toBe('2027-01-14T00:30'))
  it.each([
    ['2027-01-13T21:59', 2, false],
    ['2027-01-14T00:30', 2, true],
    ['2027-01-14T05:59', 2, true],
    ['2027-01-14T06:00', 3, false],
  ])('at %s the shift is %i', (now, id, isNow) => {
    const sorted = sortShifts(all, now)
    expect([sorted.next?.id, sorted.isNow]).toEqual([id, isNow])
  })
  it('has no next shift after the last one', () => {
    const { next, earlier } = sortShifts(all, '2027-02-01T00:00')
    expect([next, earlier.map((item) => item.id)]).toEqual([null, [3, 2, 1]])
  })
  it('names days and weeks', () => {
    expect(['2027-01-12', '2027-01-13', '2027-01-14', '2027-01-20'].map((day) => daysAway(day, '2027-01-13'))).toEqual(['Started yesterday', 'Today', 'Tomorrow', 'In 7 days'])
    expect(byWeek([mine(1, '2027-01-17', '', ''), mine(2, '2027-01-18', '', ''), mine(3, '2027-01-27', '', '')], '2027-01-13').map((item) => item.title)).toEqual(['This week', 'Next week', 'Week of 25 Jan 2027'])
  })
  it('marks new and changed shifts from the unread messages', () => {
    const note = (title: string, message: string): Notification => ({ id: 1, type: 'schedule_published', title, message, related_url: '/my-shifts', is_read: false, created_at: '2026-12-26T10:00:01Z' })
    const news = [note('New shifts', 'Your shifts from 2027-01-11 to 2027-01-17 are ready.'), note('A shift changed', 'Your shifts around 2027-01-13 changed. Please check them.')]
    expect(newsMark(mine(1, '2027-01-13', '', '', '2026-12-20T10:00:00Z', '2026-12-26T10:00:00Z'), news)).toBe('Changed')
    expect(newsMark(mine(2, '2027-01-14', '', '', '2026-12-26T10:00:00Z'), news)).toBe('New')
    expect(newsMark(mine(3, '2027-01-14', '', '', '2026-12-20T10:00:00Z'), news)).toBe(null)
  })
})

describe('staff', () => {
  it('writes when a person can work', () => {
    expect(availabilityText(null)).toBe('Any day, any shift')
    expect(availabilityText({ days_off: ['sun', 'mon', 'fri'], shifts: ['evening', 'morning'], max_hours_week: 40 })).toBe('Not on Monday, Friday and Sunday. Morning and evening only. At most 40 hours.')
  })
  it('sends all shifts as no limit', () => expect(toAvailability({ daysOff: ['sun'], shifts: ['morning', 'evening', 'night'], maxHours: null })).toEqual({ days_off: ['sun'], shifts: [] }))
  it('finds Amharic names, and people by department', () => {
    const staff = [{ name: 'ሰላም ምሳሌ', department: 'front_desk', is_active: true }, { name: 'Hana', role: 'Cook', department: 'f_and_b', is_active: true }, { name: 'Old', department: 'f_and_b', is_active: false }] as Staff[]
    const find = (text: string, department = '', active = true) => filterStaff(staff, { text, department, active }).map((item) => item.name)
    expect([find('ምሳሌ'), find('cook ha'), find('', 'f_and_b'), find('', '', false)]).toEqual([['ሰላም ምሳሌ'], ['Hana'], ['Hana'], ['Old']])
  })
})
