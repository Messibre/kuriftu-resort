'use client'
import { api } from './client'
import { useChange, useRead } from './hooks'
import type { DateRange, EventInput, HolidayDay, ResortEvent } from './types'

export const useEvents = (range: DateRange) => useRead<{ events: ResortEvent[] }>('events', '/events', range)
export const useHolidays = (range: DateRange) => useRead<{ holidays: HolidayDay[] }>('holidays', '/holidays', range)

export const useAddEvent = () => useChange((input: EventInput) => api.post<unknown>('/events', input), ['events', 'forecast', 'pricing'])
export const useUpdateEvent = () =>
  useChange(({ id, ...input }: ResortEvent) => api.put<unknown>(`/events/${id}`, input), ['events', 'forecast', 'pricing'])
export const useDeleteEvent = () => useChange((id: number) => api.delete<unknown>(`/events/${id}`), ['events', 'forecast', 'pricing'])
