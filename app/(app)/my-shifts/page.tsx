import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'My shifts' }

export default async function MyShiftsPage() {
  await requireRole('owner', 'manager', 'staff')
  return <PageHeader title="My shifts" />
}
