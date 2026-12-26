import { SetupNotice } from '@/components/ui/notice'
import type { Missing } from '@/lib/api/types'

/** Managers can add room types themselves. Only the owner can change Settings. */
export function MissingSetup({ missing, isOwner }: { missing: Missing; isOwner: boolean }) {
  const here = missing.filter((item) => item.href.startsWith('/forecast'))
  const settings = missing.filter((item) => !here.includes(item))
  if (missing.length === 0) return null
  return (
    <div className="mb-8 space-y-3">
      <SetupNotice missing={settings} canFix={isOwner} />
      <SetupNotice missing={here} />
    </div>
  )
}
