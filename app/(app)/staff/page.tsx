import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { StaffView } from './staff-view'

export const metadata: Metadata = { title: 'Staff' }

export default async function StaffPage() {
  const me = await requireRole('owner', 'manager')
  return <StaffView currency={me.currency} isOwner={me.role === 'owner'} />
}
