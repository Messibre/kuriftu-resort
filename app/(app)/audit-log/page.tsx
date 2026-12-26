import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { AuditView } from './audit-view'

export const metadata: Metadata = { title: 'Audit log' }

export default async function AuditLogPage() {
  const me = await requireRole('owner', 'manager')
  return <AuditView today={me.today} isOwner={me.role === 'owner'} />
}
