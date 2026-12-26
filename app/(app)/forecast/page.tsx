import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { ForecastView } from './forecast-view'

export const metadata: Metadata = { title: 'Forecast and prices' }

export default async function ForecastPage() {
  const me = await requireRole('owner', 'manager')
  return <ForecastView today={me.today} currency={me.currency} isOwner={me.role === 'owner'} />
}
