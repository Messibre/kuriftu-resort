import type { Metadata } from 'next'
import { NewPasswordForm } from '@/components/new-password-form'

export const metadata: Metadata = { title: 'Accept invitation' }

export default async function AcceptInvitePage({ searchParams }: PageProps<'/accept-invite'>) {
  const { token } = await searchParams
  return <NewPasswordForm type="invite" token={typeof token === 'string' ? token : null} />
}
