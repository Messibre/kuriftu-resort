'use client'
import { api } from './client'
import { useChange, useRead, type ReadOptions } from './hooks'
import type { InviteInput, Ok, UserAccount, UserChange } from './types'

export const useUsers = (options?: ReadOptions) => useRead<{ users: UserAccount[] }>('users', '/users', {}, options)
/** The link is shown once. Nobody gets an email. */
export const useInviteUser = () =>
  useChange((input: InviteInput) => api.post<{ user_id: string; invite_link: string }>('/users/invite', input), ['users', 'staff'])
export const useUpdateUser = () =>
  useChange(({ user_id, ...change }: UserChange & { user_id: string }) => api.put<Ok>(`/users/${user_id}`, change), ['users', 'staff', 'me'])
export const useResetLink = () => useChange((userId: string) => api.post<{ reset_link: string }>(`/users/${userId}/reset-link`), ['users'])
