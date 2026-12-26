import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { ScheduleView } from './schedule-view'

export const metadata: Metadata = { title: 'Schedule' }

export default async function SchedulePage() {
  const me = await requireRole('owner', 'manager')
  return <ScheduleView today={me.today} currency={me.currency} isOwner={me.role === 'owner'} />
}
