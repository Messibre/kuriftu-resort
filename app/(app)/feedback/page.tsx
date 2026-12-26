import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'Feedback' }

export default async function FeedbackPage() {
  await requireRole('owner', 'manager')
  return <PageHeader title="Feedback" />
}
