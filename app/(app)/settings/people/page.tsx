import type { Metadata } from 'next'
import { requireRole } from '@/lib/server/session'
import { PeopleView } from './people-view'

export const metadata: Metadata = { title: 'People and access' }

export default async function PeoplePage() {
  const me = await requireRole('owner')
  return <PeopleView myId={me.user_id} />
}
