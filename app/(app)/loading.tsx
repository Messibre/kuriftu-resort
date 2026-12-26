import { Skeleton, SlowNotice } from '@/components/ui/states'

export default function Loading() {
  return (
    <div className="space-y-6">
      <SlowNotice />
      <Skeleton lines={6} label="Loading the page" />
    </div>
  )
}
