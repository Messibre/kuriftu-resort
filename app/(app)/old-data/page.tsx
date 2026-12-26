import type { Metadata } from 'next'
import { PageHeader } from '@/components/ui/page'
import { requireRole } from '@/lib/server/session'
import { OldDataReview } from './old-data-review'

export const metadata: Metadata = { title: 'Changes from the old website' }

export default async function OldDataPage() {
  await requireRole('owner', 'manager')
  return (
    <>
      <PageHeader
        title="Changes from the old website"
        intro="The old website said these were saved, but they only stayed in this browser. Nobody else could see them. Send what is still right, and delete the rest."
      />
      <OldDataReview />
    </>
  )
}
