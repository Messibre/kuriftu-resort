'use client'
import { api } from './client'
import { useChange, useRead } from './hooks'
import type { Day, Forecast, ModelList, Ok, OverrideInput } from './types'

export const useForecast = (days = 30) => useRead<Forecast>('forecast', '/forecast', { days })
export const useModel = () => useRead<ModelList>('model', '/model')

const AFTER = ['forecast', 'pricing', 'revenue', 'staffing', 'schedule', 'notifications'] as const
export const useSetRooms = () => useChange((input: OverrideInput) => api.post<Ok>('/override', input), [...AFTER])
export const useRemoveSetRooms = () => useChange((date: Day) => api.delete<Ok>(`/override/${date}`), [...AFTER])
