import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { AssistantView } from './assistant-view'

export const metadata: Metadata = { title: 'Assistant' }

export default async function AssistantPage() {
  await requireRole('owner', 'manager')
  return <AssistantView />
}
