import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'Audit log' }

export default async function AuditLogPage() {
  await requireRole('owner', 'manager')
  return <PageHeader title="Audit log" />
}
