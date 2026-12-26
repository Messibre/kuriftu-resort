import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'Staff' }

export default async function StaffPage() {
  await requireRole('owner', 'manager')
  return <PageHeader title="Staff" />
}
