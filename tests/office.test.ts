import { describe, expect, it } from 'vitest'
import { hasRoomNumber, sentimentFor, summarize } from '@/app/(app)/feedback/summary'
import { notificationLink } from '@/app/(app)/notifications/link'
import { exportRange, promotionState, timeLeft } from '@/app/(app)/promotions/groups'
import { freeStaff, isLastOwner } from '@/app/(app)/settings/people/accounts'
import { departmentKey, numberOf, peopleFor } from '@/app/(app)/settings/rules'
import { ApiError, fieldErrors } from '@/lib/api/client'
import type { Promotion, Setting, Staff, UserAccount } from '@/lib/api/types'

const today = '2026-12-26'
const promotion = (change: Partial<Promotion>): Promotion => ({
  id: 1, title: 'Rest', description: null, start_date: '2026-12-20', end_date: '2026-12-31', discount_percent: 10, room_types: [], is_active: true, ...change,
})

describe('promotions', () => {
  it.each([
    [{}, 'running', '5 days left after today'],
    [{ end_date: today }, 'running', 'Last day is today'],
    [{ start_date: today }, 'running', '5 days left after today'],
    [{ start_date: '2026-12-27' }, 'coming', 'Starts tomorrow'],
    [{ start_date: '2026-12-29' }, 'coming', 'Starts in 3 days'],
    [{ is_active: false }, 'off', null],
    [{ end_date: '2026-12-25' }, 'finished', null],
    [{ end_date: '2026-12-25', is_active: false }, 'finished', null],
  ] as const)('%o is %s', (change, state, left) => {
    expect(promotionState(promotion(change), today)).toBe(state)
    expect(timeLeft(promotion(change), today)).toBe(left)
  })
  it('puts all promotions in the file, but never more than 400 days', () => {
    expect(exportRange([], today)).toEqual({ start_date: today, end_date: today })
    expect(exportRange([promotion({}), promotion({ start_date: '2026-11-01' })], today)).toEqual({ start_date: '2026-11-01', end_date: '2026-12-31' })
    expect(exportRange([promotion({ start_date: '2020-01-01' })], today)).toEqual({ start_date: '2025-11-27', end_date: '2026-12-31' })
  })
})

describe('feedback', () => {
  it('gives no average without answers', () => expect(summarize([])).toMatchObject({ answers: 0, average: null }))
  it('counts ratings and moods', () => {
    const result = summarize([{ rating: 2, sentiment: 'negative' }, { rating: 5, sentiment: 'positive' }, { rating: 5, sentiment: 'positive' }])
    expect(result).toMatchObject({ answers: 3, average: 4 })
    expect(result.ratings.map((item) => item.count)).toEqual([2, 0, 0, 1, 0])
    expect(result.sentiments.map((item) => item.count)).toEqual([2, 0, 1])
  })
  it('suggests a mood', () => expect([1, 2, 3, 4, 5].map(sentimentFor)).toEqual(['negative', 'negative', 'neutral', 'positive', 'positive']))
  it('sees room numbers', () => {
    for (const text of ['Room 12 was cold', 'in room no. 204', 'rm 7', 'ክፍል 12 ቀዝቃዛ ነበር', 'room #3']) expect(hasRoomNumber(text), text).toBe(true)
    for (const text of ['The room was cold', 'We had 2 rooms', 'one room 3 nights', 'mushroom 12', 'ክፍሉ ጥሩ ነው']) expect(hasRoomNumber(text), text).toBe(false)
  })
})

describe('notification links', () => {
  it.each([
    ['/schedule', 'manager', '/schedule'],
    ['/scheduling', 'manager', '/schedule'],
    ['/feedback?sentiment=negative', 'owner', '/feedback?sentiment=negative'],
    ['/', 'owner', '/'],
    ['/schedule', 'staff', null],
    ['/unknown', 'owner', null],
    ['//evil.test', 'owner', null],
    ['https://evil.test', 'owner', null],
    [null, 'owner', null],
  ] as const)('%s for %s', (url, role, expected) => expect(notificationLink(url, role)).toBe(expected))
})

describe('settings', () => {
  it('makes a department key', () => {
    expect(departmentKey(' Spa and pool ')).toBe('spa_and_pool')
    expect([departmentKey(''), departmentKey('9'), departmentKey('ስፓ')]).toEqual([null, null, null])
  })
  it('counts people like the server', () => {
    const rule = { guest_ratio: 15, min_staff: 3, max_staff: null }
    expect([peopleFor(0, rule), peopleFor(45, rule), peopleFor(46, rule), peopleFor(120, { ...rule, max_staff: 5 })]).toEqual([3, 3, 4, 5])
  })
  it('reads only real numbers', () => {
    const settings = [{ key: 'total_rooms', value: '60' }, { key: 'low_demand_threshold', value: 0 }] as Setting[]
    expect([numberOf(settings, 'total_rooms'), numberOf(settings, 'low_demand_threshold')]).toEqual([null, 0])
  })
})

describe('form errors', () => {
  it('keeps the server message when the page found nothing itself', () => {
    const error = new ApiError('invalid', 'Please check the marked fields.', 422, { email: 'Not an email.', role: 'Wrong.' })
    expect(fieldErrors(error, { email: undefined, role: 'Choose a role.' })).toEqual({ email: 'Not an email.', role: 'Choose a role.' })
    expect(fieldErrors(null)).toEqual({})
  })
})

describe('accounts', () => {
  const user = (user_id: string, change: Partial<UserAccount> = {}): UserAccount => ({
    user_id, email: `${user_id}@example.test`, full_name: null, role: 'owner', staff_id: null, is_active: true, created_at: '', ...change,
  })
  it('knows the last owner', () => {
    const [a, off, manager] = [user('a'), user('b', { is_active: false }), user('c', { role: 'manager' })]
    expect(isLastOwner(a, [a, off, manager])).toBe(true)
    expect(isLastOwner(a, [a, user('d')])).toBe(false)
    expect([isLastOwner(off, [a, off]), isLastOwner(manager, [a, manager])]).toEqual([false, false])
  })
  it('offers only free people from the staff list', () => {
    const person = (staff_id: number, is_active = true) => ({ staff_id, name: `P${staff_id}`, department: 'front_desk', is_active }) as Staff
    const staff = [person(1), person(2), person(3, false), person(4)]
    const users = [user('a', { staff_id: 1 }), user('b', { staff_id: 2, is_active: false }), user('c', { staff_id: 3 })]
    expect(freeStaff(staff, users).map((item) => item.value)).toEqual(['2', '4'])
    expect(freeStaff(staff, users, users[2]).map((item) => item.value)).toEqual(['2', '3', '4'])
  })
})
