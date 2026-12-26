import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'Schedule' }

export default async function SchedulePage() {
  await requireRole('owner', 'manager')
  return <PageHeader title="Schedule" />
}
