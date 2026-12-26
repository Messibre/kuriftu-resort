import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'Notifications' }

export default async function NotificationsPage() {
  await requireRole('owner', 'manager', 'staff')
  return <PageHeader title="Notifications" />
}
