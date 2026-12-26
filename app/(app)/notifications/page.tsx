import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { NotificationsView } from './notifications-view'

export const metadata: Metadata = { title: 'Notifications' }

export default async function NotificationsPage() {
  const me = await requireRole('owner', 'manager', 'staff')
  return <NotificationsView role={me.role} />
}
