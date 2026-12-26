import type { Metadata } from 'next'
import { Waking } from '@/components/shell/waking'
import { safeNext } from '@/lib/server/security'

export const metadata: Metadata = { title: 'Starting' }

export default async function StartingPage({ searchParams }: PageProps<'/starting'>) {
  const { next } = await searchParams
  const target = safeNext(typeof next === 'string' ? next : null)
  return <Waking bare goTo={`/api/auth/refresh?next=${encodeURIComponent(target)}`} />
}
