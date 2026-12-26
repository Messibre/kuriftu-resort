'use client'
import { api } from './client'
import { useChange, useRead } from './hooks'
import type { DateRange, Occupancy, OccupancyInput, Ok, Revenue } from './types'

export const useRevenue = (range: DateRange) => useRead<Revenue>('revenue', '/revenue', range)
export const useOccupancy = (range: DateRange) => useRead<Occupancy>('occupancy', '/occupancy', range)
export const useSaveOccupancy = () =>
  useChange((input: OccupancyInput) => api.put<Ok>('/occupancy', input), ['occupancy', 'revenue', 'forecast'])
