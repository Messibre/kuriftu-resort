'use client'
import { api, download } from './client'
import { useChange, useRead } from './hooks'
import type { Ok, Setting, SettingKey, StaffingRule, StaffingRules, SystemStatus } from './types'

const EVERYTHING = ['settings', 'staffing-rules', 'forecast', 'pricing', 'revenue', 'staffing', 'schedule', 'occupancy', 'me', 'system'] as const

export const useSettings = () => useRead<{ settings: Setting[] }>('settings', '/settings')
export const useSaveSettings = () =>
  useChange((settings: Partial<Record<SettingKey, unknown>>) => api.put<Ok>('/settings', { settings }), [...EVERYTHING])
export const useStaffingRules = () => useRead<StaffingRules>('staffing-rules', '/settings/staffing-rules')
export const useSaveStaffingRules = () =>
  useChange((rules: StaffingRule[]) => api.put<unknown>('/settings/staffing-rules', { rules }), [...EVERYTHING])

export const useSystem = () => useRead<SystemStatus>('system', '/system')
export const useActivateModel = () => useChange((version: string) => api.post<unknown>('/model/activate', { version }), ['model', ...EVERYTHING])
export const useRollbackModel = () => useChange((_: void) => api.post<unknown>('/model/rollback'), ['model', ...EVERYTHING])
export const useDownloadBackup = () => useChange((_: void) => download('/backup', {}, 'gezana-backup.json'), [])
