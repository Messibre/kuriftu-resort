import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { RevenueView } from './revenue-view'

export const metadata: Metadata = { title: 'Revenue' }

export default async function RevenuePage() {
  const me = await requireRole('owner', 'manager')
  return <RevenueView today={me.today} isOwner={me.role === 'owner'} />
}
