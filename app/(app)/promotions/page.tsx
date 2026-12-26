import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'Promotions' }

export default async function PromotionsPage() {
  await requireRole('owner', 'manager')
  return <PageHeader title="Promotions" />
}
