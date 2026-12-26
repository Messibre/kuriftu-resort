import { describe, expect, it } from 'vitest'
import {
  addDays, daysBetween, daysInRange, formatDay, formatEthiopian, formatRange, formatTimestamp, fromEthiopian, isDay,
  resortToday, startOfWeek, toEthiopian, weekdayName,
} from '@/lib/dates'

describe('Ethiopian dates', () => {
  it.each([
    ['2026-12-26', '17 Tahsas 2019'],
    ['2023-09-11', '6 Pagume 2015'],
    ['2023-09-12', '1 Meskerem 2016'],
    ['2024-02-29', '21 Yekatit 2016'],
    ['2024-09-10', '5 Pagume 2016'],
    ['2024-09-11', '1 Meskerem 2017'],
    ['2025-09-11', '1 Meskerem 2018'],
    ['2026-01-07', '29 Tahsas 2018'],
    ['2027-09-11', '6 Pagume 2019'],
    ['2027-09-12', '1 Meskerem 2020'],
    ['2028-01-20', '11 Tir 2020'],
    ['2028-02-29', '21 Yekatit 2020'],
  ])('%s is %s', (day, expected) => expect(formatEthiopian(day)).toBe(expected))

  it('goes there and back for every day of 20 years', () => {
    for (const day of daysInRange('2015-01-01', '2035-12-31')) expect(fromEthiopian(toEthiopian(day))).toBe(day)
  })

  it('agrees with the calendar built into Node for 20 years', () => {
    const format = new Intl.DateTimeFormat('en-US-u-ca-ethiopic', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' })
    for (const day of daysInRange('2015-01-01', '2035-12-31')) {
      const part = Object.fromEntries(format.formatToParts(new Date(`${day}T00:00:00Z`)).map(({ type, value }) => [type, Number.parseInt(value, 10)]))
      expect(toEthiopian(day), day).toEqual({ year: part.year, month: part.month, day: part.day })
    }
  })

  it('refuses days that do not exist', () => {
    expect(() => fromEthiopian({ year: 2016, month: 13, day: 6 })).toThrow()
    expect(fromEthiopian({ year: 2015, month: 13, day: 6 })).toBe('2023-09-11')
  })
})

describe('days', () => {
  it('uses the day in Addis Ababa, not the day of the phone', () => {
    expect(resortToday(new Date('2026-12-25T20:59:59Z'))).toBe('2026-12-25')
    expect(resortToday(new Date('2026-12-25T21:00:00Z'))).toBe('2026-12-26')
  })
  it('counts over leap days and years', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2024-02-01', '2024-03-01')).toBe(29)
    expect(daysInRange('2027-01-02', '2027-01-01')).toEqual([])
  })
  it('knows weekdays and the Monday of a week', () => {
    expect(weekdayName('2026-12-26')).toBe('Saturday')
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21')
    expect(startOfWeek('2026-12-28')).toBe('2026-12-28')
  })
  it('refuses texts that are not days', () => {
    expect(isDay('2026-02-30')).toBe(false)
    expect(isDay('2026-2-3')).toBe(false)
    expect(() => addDays('tomorrow', 1)).toThrow()
  })
  it('writes days and times', () => {
    expect(formatDay('2026-12-26', 'long')).toBe('Saturday 26 December 2026')
    expect(formatRange('2026-12-26', '2027-01-03')).toBe('Sat 26 Dec 2026 to Sun 3 Jan 2027')
    expect(formatRange('2026-12-20', '2026-12-26')).toBe('20 Dec to 26 Dec 2026')
    expect(formatTimestamp('2026-12-25T22:05:00Z')).toBe('26 Dec 2026, 01:05')
    expect(formatTimestamp('nonsense')).toBe('Unknown time')
  })
})
