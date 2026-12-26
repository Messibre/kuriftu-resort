'use client'
import { useRead } from './hooks'
import type { AuditFilter, AuditLog } from './types'

export const useAuditLog = (filter: AuditFilter) => useRead<AuditLog>('audit', '/audit-log', filter)
