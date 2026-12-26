import { beforeEach, describe, expect, it } from 'vitest'
import { countToSend, priceToSend, readOldItems, removeOldChats, removeOldItem, shiftToSend, type OldCount, type OldPrice, type OldShift } from '@/lib/old-local-data'

class MemoryStorage {
  data = new Map<string, string>()
  get length() { return this.data.size }
  key(index: number) { return [...this.data.keys()][index] ?? null }
  getItem(key: string) { return this.data.get(key) ?? null }
  setItem(key: string, value: string) { this.data.set(key, value) }
  removeItem(key: string) { this.data.delete(key) }
}
let store: MemoryStorage
const put = (key: string, value: unknown) => store.setItem(key, JSON.stringify(value))
beforeEach(() => { store = new MemoryStorage() })

const shift = { id: 'local-1', staff_id: '7', staff_name: 'Hana', email: 'h@resort.local', department: 'f_b', date: '2026-12-22', shift_key: 'night', shift_start: '22:00', shift_end: '06:00' }

describe('old data in the browser', () => {
  it('reads the three kinds and makes them ready to send', () => {
    put('pricing-overrides-v1', [{ date: '2026-12-24', approved_price: 5200, reason: 'Holiday' }])
    put('staff-overrides-v1', [{ date: '2026-12-24', department: 'f_b', recommended_count: 3, approved_count: 0, reason: '' }])
    put('final-schedule-v1:2026-12-21', [shift])
    put('something-else', [1])
    const [scheduleItem, priceItem, countItem] = readOldItems(store)
    expect(shiftToSend(scheduleItem as OldShift, 9)).toEqual({ staff_id: 9, date: '2026-12-22', shift_start: '22:00', shift_end: '06:00', department: 'f_and_b' })
    expect(priceToSend(priceItem as OldPrice, 'Suite')).toEqual({ date: '2026-12-24', room_type: 'Suite', approved_price: 5200, note: 'Holiday' })
    expect(countToSend(countItem as OldCount)).toEqual({ date: '2026-12-24', department: 'f_and_b', approved_count: 0, reason: 'Sent from the old website' })
  })
  it('skips days off and shows damaged rows as unreadable', () => {
    put('final-schedule-v1:2026-12-21', [{ ...shift, shift_key: 'off', shift_start: null, shift_end: null }, { ...shift, date: 'soon' }])
    put('pricing-overrides-v1', [{ date: '2026-12-24', approved_price: null }, null, 'x'])
    store.setItem('staff-overrides-v1', '{broken')
    expect(readOldItems(store).map((item) => item.kind)).toEqual(Array(5).fill('unreadable'))
  })
  it('removes one item, keeps the others, and removes the key at the end', () => {
    put('pricing-overrides-v1', [{ date: '2026-12-24', approved_price: 1 }, { date: '2026-12-25', approved_price: 2 }])
    const [first, second] = readOldItems(store)
    removeOldItem(store, first!)
    expect(readOldItems(store)).toEqual([second])
    removeOldItem(store, second!)
    expect(store.length).toBe(0)
  })
  it('deletes only old chats', () => {
    for (const key of ['chatbot-session-id', 'chatbot-messages:a', 'chatbot-messages', 'pricing-overrides-v1']) put(key, [])
    removeOldChats(store)
    expect([...store.data.keys()]).toEqual(['pricing-overrides-v1'])
  })
})
