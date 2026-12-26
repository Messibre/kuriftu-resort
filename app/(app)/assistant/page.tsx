import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'Assistant' }

export default async function AssistantPage() {
  await requireRole('owner', 'manager')
  return <PageHeader title="Assistant" />
}
