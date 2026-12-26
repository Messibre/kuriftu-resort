'use client'
import { api } from './client'
import { useChange, useRead } from './hooks'
import type {
  DateRange, GenerateResult, MyShifts, Ok, PublishResult, Schedule, ShiftInput, ShiftResult, Staffing, StaffingOverrideInput,
} from './types'

export const useSchedule = (range: DateRange) => useRead<Schedule>('schedule', '/schedule', range)
export const useStaffing = (range: DateRange) => useRead<Staffing>('staffing', '/staffing', range)
export const useMyShifts = (range: DateRange) => useRead<MyShifts>('my-shifts', '/my/shifts', range)

export const useGenerateSchedule = () => useChange((range: DateRange) => api.post<GenerateResult>('/schedule/generate', range), ['schedule', 'revenue'])
export const usePublishSchedule = () =>
  useChange((range: DateRange) => api.post<PublishResult>('/schedule/publish', range), ['schedule', 'my-shifts', 'notifications'])
export const useAddShift = () => useChange((input: ShiftInput) => api.post<ShiftResult>('/schedule/shifts', input), ['schedule', 'my-shifts', 'revenue'])
export const useUpdateShift = () =>
  useChange(({ id, ...input }: Partial<ShiftInput> & { id: number }) => api.put<ShiftResult>(`/schedule/shifts/${id}`, input), ['schedule', 'my-shifts', 'revenue'])
export const useDeleteShift = () => useChange((id: number) => api.delete<unknown>(`/schedule/shifts/${id}`), ['schedule', 'my-shifts', 'revenue'])
export const useClearStaffCount = () =>
  useChange(({ date, department }: { date: string; department: string }) => api.delete<Ok>(`/staffing/override/${date}/${encodeURIComponent(department)}`), ['staffing', 'schedule', 'revenue'])
export const useSetStaffCount = () =>
  useChange((input: StaffingOverrideInput) => api.post<Ok>('/staffing/override', input), ['staffing', 'schedule', 'revenue'])
