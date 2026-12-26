import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChatConnection, strongParts } from '@/app/(app)/assistant/chat-connection'
import { byDay, oneByOne, priceState, suggestionsAtApproval, type RowResult } from '@/app/(app)/forecast/prices'
import { forecastMiss, missingDays, presetRange, readRange } from '@/app/(app)/revenue/revenue'
import { ApiError } from '@/lib/api/client'
import type { AuditEntry, PriceRow, RevenueDay } from '@/lib/api/types'

const row = (changes: Partial<PriceRow> = {}): PriceRow => ({
  date: '2027-01-20', weekday: 'Wednesday', occupancy_pct: 60, demand: 'medium', room_type: 'Standard', suggested_price: 100, reasons: [], steps: [],
  base_rate: 100, approved: null, ...changes,
})
const approved = (price: number) => ({ price, note: null, by: 'a@b.c', at: '2026-12-26T10:00:00Z' })

describe('prices', () => {
  it('reads the suggestion of the newest approval from the log', () => {
    const entry = (details: AuditEntry['details']): AuditEntry => ({ id: 1, at: '', actor: '', actor_role: null, action: '', details })
    const found = suggestionsAtApproval([
      entry({ date: '2027-01-20', name: 'Standard', changed: { note: { from: null, to: 'x' } } }),
      entry({ date: '2027-01-20', name: 'Standard', changed: { suggested_price: { from: 90, to: 95 } } }),
      entry({ date: '2027-01-20', name: 'Standard', values: { suggested_price: 90 } }),
      entry({ date: '2027-01-21', name: 'Standard', values: { suggested_price: null } }),
    ])
    expect([...found]).toEqual([['2027-01-20 Standard', 95]])
  })
  it('warns only when the suggestion changed after the approval', () => {
    expect(priceState(row(), undefined).kind).toBe('waiting')
    expect(priceState(row({ approved: approved(100) }), 80).kind).toBe('approved')
    expect(priceState(row({ approved: approved(120) }), 100).kind).toBe('own')
    expect(priceState(row({ approved: approved(80) }), 80)).toEqual({ kind: 'check', before: 80 })
    expect(priceState(row({ approved: approved(80) }), undefined)).toEqual({ kind: 'check', before: null })
  })
  it('groups by day', () => expect(byDay([row(), row({ room_type: 'Suite' }), row({ date: '2027-01-21' })]).map((day) => day.rows.length)).toEqual([2, 1]))
  it('keeps going after a refused row and stops when the server is down', async () => {
    const results: RowResult[] = []
    const send = (item: string) =>
      item === 'ok' ? Promise.resolve() : Promise.reject(new ApiError(item === 'bad' ? 'invalid' : 'service_down', item, item === 'bad' ? 422 : 0))
    expect(await oneByOne(['ok', 'bad', 'ok', 'down', 'ok'], send, (_, result) => results.push(result))).toEqual(['ok', 'ok'])
    expect(results.map((result) => result.ok)).toEqual([true, false, true, false, false])
  })
})

describe('revenue', () => {
  const day = (changes: Partial<RevenueDay>): RevenueDay => ({
    date: '2026-12-24', kind: 'actual', rooms: 54, occupancy_pct: 45, average_rate: 1, revenue: 54, forecast_before: 68, forecast_made_on: '2026-12-23', ...changes,
  })
  it('uses the same 7 days as Today', () => {
    expect(presetRange('last7', '2026-12-26')).toEqual({ start_date: '2026-12-19', end_date: '2026-12-25' })
    expect(readRange('2026-12-30', '2026-12-01', '2026-12-26').start_date).toBe('2026-12-19')
  })
  it('knows the length of a month', () => {
    expect(presetRange('month', '2028-02-10')).toEqual({ start_date: '2028-02-01', end_date: '2028-02-29' })
    expect(presetRange('month', '2026-12-26').end_date).toBe('2026-12-31')
  })
  it('does not call today missing', () => {
    const days = [day({}), day({ date: '2026-12-25', kind: 'none' }), day({ date: '2026-12-26', kind: 'forecast' })]
    expect(missingDays(days, '2026-12-26')).toEqual(['2026-12-25'])
  })
  it('says how wrong the forecast was', () => {
    expect(forecastMiss(day({}))).toBe('14 rooms too high')
    expect(forecastMiss(day({ rooms: 69 }))).toBe('1 room too low')
    expect(forecastMiss(day({ forecast_before: null }))).toBeNull()
  })
})

describe('chat', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  function setUp() {
    let id: string | null = null
    let tickets = 0
    const sockets: { sent: string[]; onmessage: ((e: MessageEvent) => void) | null; onclose: ((e: CloseEvent) => void) | null; send: (t: string) => void; close: () => void }[] = []
    const getTicket = vi.fn(async (session?: string) => ({ ticket: `t${(tickets += 1)}`, session_id: session ?? 's1', ws_url: 'ws://x' }))
    const addresses: string[] = []
    const chat = new ChatConnection({
      getTicket,
      openSocket: (address) => {
        addresses.push(address)
        const socket = { sent: [] as string[], onmessage: null, onclose: null, send: (t: string) => void socket.sent.push(t), close: () => undefined }
        sockets.push(socket)
        return socket
      },
      session: { read: () => id, write: (next) => void (id = next) },
    })
    const say = (message: unknown) => sockets.at(-1)!.onmessage!({ data: JSON.stringify(message) } as MessageEvent)
    const drop = (code = 1006) => sockets.at(-1)!.onclose!({ code } as CloseEvent)
    const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms)
    return { chat, say, drop, wait, addresses, getTicket }
  }
  const history = (...messages: string[]) => ({ type: 'history', session_id: 's1', messages: messages.map((content, index) => ({ role: index % 2 ? 'assistant' : 'user', content, at: '' })) })

  it('asks, answers, and reconnects with a new ticket for the same conversation', async () => {
    const { chat, say, drop, wait, addresses, getTicket } = setUp()
    chat.start()
    await wait()
    say(history())
    chat.setDraft('How many?')
    chat.ask()
    expect(chat.getState()).toMatchObject({ waiting: 'How many?', draft: '' })
    say({ type: 'answer', content: '60', sources: [{ name: 'Forecast', latest: null }], at: 'now' })
    drop()
    expect(chat.getState().status).toBe('reconnecting')
    await wait(1000)
    say(history('How many?', '60'))
    expect(addresses).toEqual(['ws://x/ws/chat?ticket=t1', 'ws://x/ws/chat?ticket=t2'])
    expect(getTicket).toHaveBeenLastCalledWith('s1')
    expect(chat.getState().messages[1]!.sources).toHaveLength(1)
  })
  it('gives the question back after an error or a lost connection', async () => {
    const { chat, say, drop, wait } = setUp()
    chat.start()
    await wait()
    say(history())
    chat.ask('One')
    say({ type: 'error', code: 'too_fast', message: 'Wait.' })
    expect(chat.getState()).toMatchObject({ draft: 'One', error: 'Wait.', waiting: null })
    chat.ask()
    drop()
    await wait(1000)
    say(history())
    expect(chat.getState()).toMatchObject({ draft: 'One', waiting: null })
    chat.ask()
    drop()
    await wait(1000)
    say(history('One', 'Answer'))
    expect(chat.getState()).toMatchObject({ draft: '', waiting: null })
  })
  it('stops trying after a few times', async () => {
    const { chat, drop, wait } = setUp()
    chat.start()
    for (const pause of [0, 1_000, 4_000, 10_000]) {
      await wait(pause)
      drop(4401)
    }
    expect(chat.getState().status).toBe('lost')
  })
  it('marks strong words', () => expect(strongParts('a **b** c').map((part) => part.strong)).toEqual([false, true, false]))
})
