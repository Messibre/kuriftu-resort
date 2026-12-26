import { describe, expect, it } from 'vitest'
import { actorName, auditDetails, auditSentence, auditValue } from '@/lib/audit-text'
import { readableDays } from '@/lib/dates'
import { niceTicks, runs } from '@/lib/chart'
import { departmentName, money, number, percent, readNumber, rooms, share } from '@/lib/format'

describe('numbers', () => {
  it('never shows a missing number as 0', () => {
    for (const missing of [null, undefined, Number.NaN]) {
      expect(money(missing, 'ETB')).toBe('Not set')
      expect(rooms(missing)).toBe('No data')
      expect(percent(missing, 'Not set')).toBe('Not set')
      expect(share(missing)).toBe('No data')
      expect(number(missing, 'Not enough data yet')).toBe('Not enough data yet')
    }
  })
  it('shows a real 0', () => {
    expect([money(0, 'ETB'), rooms(0), percent(0)]).toEqual(['ETB 0', '0 rooms', '0%'])
  })
  it('writes amounts', () => {
    expect(money(4500, 'ETB')).toBe('ETB 4,500')
    expect(money(4500.5, 'USD')).toBe('USD 4,500.50')
    expect(rooms(1)).toBe('1 room')
    expect(share(0.1)).toBe('10%')
    expect(departmentName('f_and_b')).toBe('Food and drinks')
    expect(departmentName('spa_and_pool')).toBe('Spa and pool')
  })
  it('reads what people type', () => {
    const rules = { label: 'the number of rooms', min: 0, max: 60, whole: true }
    expect(readNumber(' 45 ', rules)).toEqual({ value: 45 })
    expect(readNumber('0', rules)).toEqual({ value: 0 })
    expect(readNumber('', rules).error).toBe('Type the number of rooms.')
    expect(readNumber('', { ...rules, required: false })).toEqual({ value: null })
    expect(readNumber('61', rules).error).toBe('The highest number allowed is 60.')
    expect(readNumber('4.5', rules).error).toBe('Use a whole number.')
    expect(readNumber('1e3', rules).error).toBe('Use numbers only.')
    expect(readNumber('4,500.50', { label: 'the price' })).toEqual({ value: 4500.5 })
  })
})

describe('chart helpers', () => {
  it('makes round steps that reach the top', () => {
    expect(niceTicks(60)).toEqual([0, 20, 40, 60])
    expect(niceTicks(0)).toEqual([0, 1])
    expect(niceTicks(61).at(-1)).toBeGreaterThanOrEqual(61)
  })
  it('leaves a gap for a missing day', () => {
    expect(runs([1, 2, null, 4], (item) => item !== null).map((run) => run.map(({ index }) => index))).toEqual([[0, 1], [3]])
  })
})

describe('audit sentences', () => {
  it.each([
    ['schedule.published', { start_date: '2026-12-21', end_date: '2026-12-27', shifts: 42 }, 'published 42 shifts for 21 Dec to 27 Dec 2026'],
    ['schedule.generated', { start_date: '2026-12-21', end_date: '2026-12-27', shifts: 1, unfilled: 2 }, 'made a draft schedule with 1 shift for 21 Dec to 27 Dec 2026, 2 places still empty'],
    ['pricing_approvals.insert', { date: '2026-12-31', values: { approved_price: 5200, room_type: 'Suite' } }, 'approved the price 5,200 for Suite on 31 Dec'],
    ['staff_overrides.insert', { date: '2026-12-31', values: { approved_count: 1, department: 'f_and_b' } }, 'set the food and drinks team to 1 person on 31 Dec'],
    ['forecast_overrides.insert', { date: '2026-12-31', values: { new_prediction: 55 } }, 'set the expected rooms for 31 Dec to 55 rooms'],
    ['daily_occupancy.insert', { date: '2026-12-25', values: { rooms_sold: 48 } }, 'entered 48 real rooms for 25 Dec'],
    ['resort_settings.update', { id: 'total_rooms', changed: { setting_value: { from: '60', to: '72' } } }, 'changed the setting “number of rooms” from 60 to 72'],
    ['events.delete', { date: '2026-12-29', values: { event_name: 'Wedding' } }, 'deleted the event “Wedding” for 29 Dec'],
    ['resort_settings.insert', { id: 'peak_demand_threshold', values: { setting_value: 85 } }, 'set the busy day limit to 85'],
    ['resort_settings.update', { id: 'total_rooms', changed: { setting_value: { from: 60, to: 72 }, confirmed_at: { from: null, to: '2026-12-26T09:00:00Z' } } }, 'changed the setting “number of rooms” from 60 to 72'],
    ['resort_settings.update', { id: 'total_rooms', changed: { confirmed_at: { from: null, to: '2026-12-26T09:00:00Z' } } }, 'confirmed the setting “number of rooms”'],
    ['staffing_rules.update', { name: 'f_and_b', changed: { rate_confirmed_at: { from: null, to: '2026-12-26T09:00:00Z' } } }, 'confirmed the hourly pay for Food and drinks'],
    ['promotions.update', { name: 'Weekday rest', changed: { is_active: { from: true, to: false } } }, 'switched off the promotion “Weekday rest”'],
    ['staff_schedule.update', { name: 'f_and_b', changed: { date: { from: '2027-01-11', to: '2027-01-12' }, source: { from: 'generated', to: 'manual' } } }, 'changed a food and drinks shift (date from Mon 11 Jan 2027 to Tue 12 Jan 2027)'],
    ['forecast_overrides.update', { date: '2027-01-26', changed: { is_current: { from: true, to: false } } }, 'stopped using an earlier entry of the expected rooms for 26 Jan'],
    ['model_versions.delete', { values: { version: 'v2' } }, 'deleted the forecast model “v2”'],
    ['export.downloaded', { name: 'feedback', start_date: '2026-12-01', end_date: '2026-12-26' }, 'downloaded the feedback file for 1 Dec to 26 Dec 2026'],
    ['something.new_thing', {}, 'something: new thing'],
  ])('%s', (action, details, expected) => expect(auditSentence({ action, details })).toBe(expected))

  it('survives broken details', () => {
    for (const details of [null, 'text', [], { changed: null, values: 3 }]) {
      expect(typeof auditSentence({ action: 'events.update', details: details as never })).toBe('string')
    }
  })
})

describe('audit details', () => {
  it('shows before and after without technical fields', () => {
    const details = { changed: { discount_percent: { from: 10, to: null }, confirmed_at: { from: null, to: 'x' } } }
    expect(auditDetails({ details })).toEqual([{ field: 'discount_percent', from: 10, to: null }])
  })
  it('shows what a new or deleted thing had, without the empty parts', () => {
    expect(auditDetails({ details: { values: { id: 1, title: 'Rest', description: null } } })).toEqual([{ field: 'title', to: 'Rest' }])
    expect(auditDetails({ details: null as never })).toEqual([])
  })
  it('writes values in words', () => {
    expect(auditValue({ days_off: ['sun'] })).toBe('days off: sun')
    expect(auditValue('f_and_b', 'department')).toBe('Food and drinks')
    expect(auditValue('2026-12-26T09:00:00+00:00')).toBe('26 Dec 2026, 12:00')
  })
})

describe('words for people', () => {
  it('never shows raw data in a sentence', () => {
    const sentence = auditSentence({ action: 'model_versions.update', details: { changed: { metrics: { from: { mae: 1 }, to: { mae: 2 } } } } })
    expect(sentence).toBe('updated the forecast model (metrics)')
    expect(actorName('system')).toBe('The system')
    expect(readableDays('For the next 7 days, first on 2026-12-26.')).toBe('For the next 7 days, first on Sat 26 Dec.')
  })
})
