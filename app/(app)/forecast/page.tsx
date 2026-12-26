import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'Forecast and prices' }

export default async function ForecastPage() {
  await requireRole('owner', 'manager')
  return <PageHeader title="Forecast and prices" />
}
