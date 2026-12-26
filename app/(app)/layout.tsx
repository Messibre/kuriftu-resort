import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { AppShell } from '@/components/shell/app-shell'
import { Providers } from '@/components/shell/providers'
import { Waking } from '@/components/shell/waking'
import { mayOpen } from '@/lib/nav'
import { getMe, pagePath } from '@/lib/server/session'

export default async function AppLayout({ children }: { children: ReactNode }) {
  const me = await getMe()
  if (!me) return <Waking />

  // Pages check the role too. Here it happens before anything is sent, so the redirect is a real one.
  const [path = '/'] = (await pagePath()).split('?')
  if (path === '/' && me.role === 'staff') redirect('/my-shifts')
  if (!mayOpen(me.role, path)) redirect('/no-access?why=page')

  return (
    <Providers key={me.user_id}>
      <AppShell me={me}>{children}</AppShell>
    </Providers>
  )
}
