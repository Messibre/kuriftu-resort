import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { TodayView } from './today-view'

export const metadata: Metadata = { title: 'Today' }

export default async function TodayPage() {
  const me = await requireRole('owner', 'manager')
  return <TodayView today={me.today} isOwner={me.role === 'owner'} />
}
