import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { FeedbackView } from './feedback-view'
import { isSentiment } from './summary'

export const metadata: Metadata = { title: 'Feedback' }

export default async function FeedbackPage({ searchParams }: PageProps<'/feedback'>) {
  const me = await requireRole('owner', 'manager')
  const { sentiment } = await searchParams
  const first = isSentiment(sentiment) ? sentiment : 'all'
  return <FeedbackView key={first} today={me.today} first={first} />
}
