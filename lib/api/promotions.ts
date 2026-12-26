'use client'
import { api } from './client'
import { useChange, useRead } from './hooks'
import type { Promotion, PromotionInput } from './types'

export const usePromotions = () => useRead<{ promotions: Promotion[] }>('promotions', '/promotions')
export const useAddPromotion = () => useChange((input: PromotionInput) => api.post<unknown>('/promotions', input), ['promotions'])
export const useUpdatePromotion = () =>
  useChange(({ id, ...input }: Promotion) => api.put<unknown>(`/promotions/${id}`, input), ['promotions'])
export const useDeletePromotion = () => useChange((id: number) => api.delete<unknown>(`/promotions/${id}`), ['promotions'])
