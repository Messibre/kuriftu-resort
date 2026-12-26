import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'Revenue' }

export default async function RevenuePage() {
  await requireRole('owner', 'manager')
  return <PageHeader title="Revenue" />
}
