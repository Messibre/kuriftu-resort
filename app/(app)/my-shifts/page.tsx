import { HydrationBoundary, QueryClient, dehydrate } from '@tanstack/react-query'
import type { Metadata } from 'next'
import type { MyShifts } from '@/lib/api/types'
import { addDays } from '@/lib/dates'
import { readApi } from '@/lib/server/read'
import { requireRole } from '@/lib/server/session'
import { MyShiftsView } from './my-shifts-view'

export const metadata: Metadata = { title: 'My shifts' }

export default async function MyShiftsPage() {
  const me = await requireRole('owner', 'manager', 'staff')
  const range = { start_date: addDays(me.today, -30), end_date: addDays(me.today, 90) }
  const shifts = await readApi<MyShifts>('/my/shifts', range)
  const client = new QueryClient()
  if (shifts) client.setQueryData(['my-shifts', '/my/shifts', range], shifts)
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <MyShiftsView range={range} serverTime={new Date().getTime()} role={me.role} />
    </HydrationBoundary>
  )
}
