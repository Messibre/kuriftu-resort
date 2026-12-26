import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { PromotionsView } from './promotions-view'

export const metadata: Metadata = { title: 'Promotions' }

export default async function PromotionsPage() {
  const me = await requireRole('owner', 'manager')
  return <PromotionsView today={me.today} />
}
