import type { Metadata } from 'next'
import { LinkButton } from '@/components/ui/button'
import { Providers } from '@/components/shell/providers'
import { LogoutButton } from '@/components/shell/logout'

export const metadata: Metadata = { title: 'No access' }

export default async function NoAccessPage({ searchParams }: PageProps<'/no-access'>) {
  const { why } = await searchParams
  const page = why === 'page'
  return (
    <Providers>
      <div className="space-y-4">
        <h1 className="text-title">{page ? 'You cannot open this page' : 'Your account is not active'}</h1>
        <p>
          {page
            ? 'Your role does not include this page. If you need it for your work, ask the owner to change your role.'
            : 'You are logged in, but this account has no access to the resort. Ask the owner to turn it on.'}
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <LinkButton href="/" variant="primary">{page ? 'Go to my start page' : 'Try again'}</LinkButton>
          <LogoutButton />
        </div>
      </div>
    </Providers>
  )
}
