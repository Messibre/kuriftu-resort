import type { Metadata } from 'next'
import { NewPasswordForm } from '@/components/new-password-form'
import { hasLogin } from '@/lib/server/session'

export const metadata: Metadata = { title: 'New password' }

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const { token } = await searchParams
  return <NewPasswordForm type="recovery" token={typeof token === 'string' ? token : null} loggedIn={await hasLogin()} />
}
