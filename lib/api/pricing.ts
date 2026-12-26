'use client'
import { api } from './client'
import { useChange, useRead } from './hooks'
import type { ApprovePriceInput, Ok, PriceRule, Pricing } from './types'

export const usePricing = (days = 30) => useRead<Pricing>('pricing', '/pricing', { days })
export const usePriceRules = () => useRead<{ rules: PriceRule[] }>('pricing-rules', '/pricing/rules')

export const useApprovePrice = () =>
  useChange((input: ApprovePriceInput) => api.post<Ok>('/pricing/approve', input), ['pricing', 'revenue'])
export const useWithdrawPrice = () =>
  useChange((row: { date: string; room_type: string }) => api.delete<Ok>(`/pricing/approve/${row.date}/${encodeURIComponent(row.room_type)}`), ['pricing', 'revenue'])
export const useSavePriceRule = () =>
  useChange((rule: PriceRule) => api.put<Ok>('/pricing/rules', rule), ['pricing-rules', 'pricing', 'revenue'])
export const useDeletePriceRule = () =>
  useChange((roomType: string) => api.delete<Ok>(`/pricing/rules/${encodeURIComponent(roomType)}`), ['pricing-rules', 'pricing', 'revenue'])
