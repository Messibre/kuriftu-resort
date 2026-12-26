'use client'
import { api } from './client'
import { useChange, useRead, type ReadOptions } from './hooks'
import type { Ok, Staff, StaffInput } from './types'

export const useStaff = (includeInactive = false, options?: ReadOptions) =>
  useRead<{ staff: Staff[] }>('staff', '/staff', { include_inactive: includeInactive }, options)

export const useAddStaff = () => useChange((input: StaffInput) => api.post<unknown>('/staff', input), ['staff', 'schedule', 'revenue'])
export const useUpdateStaff = () =>
  useChange(({ staff_id, ...input }: Partial<StaffInput> & { staff_id: number }) => api.put<unknown>(`/staff/${staff_id}`, input), ['staff', 'schedule', 'revenue'])
export const useDeleteStaff = () => useChange((id: number) => api.delete<Ok & { future_shifts: number }>(`/staff/${id}`), ['staff', 'schedule', 'revenue'])
