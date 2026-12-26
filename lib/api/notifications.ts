'use client'
import { api } from './client'
import { useChange, useRead } from './hooks'
import type { NotificationPreferences, Notifications, Ok } from './types'

export const useNotifications = (limit = 50) =>
  useRead<Notifications>('notifications', '/notifications', { limit }, { refetchInterval: 120_000 })
export const useMarkRead = () => useChange((id: number) => api.put<Ok>(`/notifications/${id}/read`), ['notifications'])
export const useMarkAllRead = () => useChange((_: void) => api.put<Ok>('/notifications/read-all'), ['notifications'])
export const useDeleteNotification = () => useChange((id: number) => api.delete<Ok>(`/notifications/${id}`), ['notifications'])
/** Removes only the ones that were read. */
export const useClearRead = () => useChange((_: void) => api.delete<{ ok: true; removed: number }>('/notifications/clear-all'), ['notifications'])

export const useNotificationPreferences = () => useRead<NotificationPreferences>('notification-preferences', '/notification-preferences')
export const useSaveNotificationPreferences = () =>
  useChange((input: Pick<NotificationPreferences, 'preferences'>) => api.put<unknown>('/notification-preferences', input), ['notification-preferences'])
