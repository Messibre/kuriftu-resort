import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'
import { Backup, System } from './care'
import { Models } from './models'
import { ResortSettings } from './resort-settings'
import { TeamRules } from './team-rules'

export const metadata: Metadata = { title: 'Settings' }

export default async function SettingsPage() {
  const me = await requireRole('owner')
  return (
    <>
      <PageHeader title="Settings" intro="Only owners see this page. Nothing changes until you save it, and every change is kept in the audit log." />
      <div>
        <ResortSettings />
        <TeamRules currency={me.currency} />
        <Models />
        <System />
        <Backup />
      </div>
    </>
  )
}
