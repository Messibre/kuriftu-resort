'use client'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { api, ApiError } from './client'

/**
 * The first part of every query key. After a change, a mutation names the areas that are now old,
 * and every screen that shows them asks the server again.
 */
export type Area =
  | 'me' | 'today' | 'forecast' | 'model' | 'pricing' | 'pricing-rules' | 'occupancy' | 'revenue' | 'events' | 'holidays'
  | 'staff' | 'staffing' | 'schedule' | 'my-shifts' | 'promotions' | 'feedback' | 'notifications' | 'notification-preferences'
  | 'audit' | 'settings' | 'staffing-rules' | 'users' | 'system'

type Query = Record<string, string | number | boolean | null | undefined>
export type ReadOptions = { enabled?: boolean }

export function useRead<T>(area: Area, path: string, query: Query = {}, options: ReadOptions & { refetchInterval?: number } = {}) {
  return useQuery<T>({
    queryKey: [area, path, query],
    queryFn: ({ signal }) => api.get<T>(path, query, signal),
    // While a new date range loads, the old one stays on screen. isPlaceholderData tells them apart.
    placeholderData: keepPreviousData,
    ...options,
  })
}

const never = () => () => {}
/**
 * False on the server and in the first picture of the browser. The menu asks for the notifications before the page is ready,
 * so a page that shows them too must first draw the same picture as the server.
 */
export const useHydrated = () => useSyncExternalStore(never, () => true, () => false)

/**
 * A change on the server. The caller's onSuccess runs only after the server said it was saved.
 * The audit log and Today are always asked again, because every change shows there.
 */
export function useChange<Input, Result>(run: (input: Input) => Promise<Result>, changes: Area[]) {
  const client = useQueryClient()
  return useMutation<Result, Error, Input>({
    mutationFn: run,
    // After a lost answer the screen asks again too, so people can see if it was saved.
    onSettled: (_result, error) => {
      if (error && !(error instanceof ApiError && error.unsure)) return
      for (const area of new Set<Area>([...changes, 'audit', 'today'])) void client.invalidateQueries({ queryKey: [area] })
    },
  })
}
