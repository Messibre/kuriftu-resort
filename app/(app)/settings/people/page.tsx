import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'People and access' }

export default async function PeoplePage() {
  await requireRole('owner')
  return <PageHeader title="People and access" />
}
