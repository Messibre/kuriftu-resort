'use client'
import { SegmentedControl, Tabs } from '@/components/ui/choice'
import { PageHeader } from '@/components/ui/page'
import { daysBetween, isDay } from '@/lib/dates'
import { useAddress } from '@/lib/use-address'
import { DayPanel } from './day-panel'
import { EventsTab } from './events-tab'
import { PricesTab } from './prices-tab'
import { RoomTypesTab } from './room-types-tab'
import { RoomsTab } from './rooms-tab'

const TABS = [
  { value: 'rooms', label: 'Rooms' },
  { value: 'prices', label: 'Prices' },
  { value: 'events', label: 'Events' },
  { value: 'rules', label: 'Room types' },
] as const
type Tab = (typeof TABS)[number]['value']

const LENGTHS = [
  { value: '7', label: '7 days' },
  { value: '14', label: '14 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
] as const

export function ForecastView({ today, currency, isOwner }: { today: string; currency: string; isOwner: boolean }) {
  const { params, set } = useAddress()
  const tab: Tab = TABS.find(({ value }) => value === params.get('tab'))?.value ?? 'rooms'
  // Today asks for the prices of the next 7 days, so that list starts with 7.
  const length = LENGTHS.find(({ value }) => value === params.get('days'))?.value ?? (tab === 'prices' ? '7' : '30')
  const days = Number(length)
  const day = params.get('day')
  // The day panel uses the same request as the list behind it, unless the day is further away.
  const reach = isDay(day) && daysBetween(today, day) >= days ? 365 : days
  const openDay = (date: string) => set({ day: date })
  const lengthControl = <SegmentedControl label="How many days" options={LENGTHS} value={length} onChange={(value) => set({ days: value })} />

  return (
    <>
      <PageHeader title="Forecast and prices" />
      <Tabs label="Forecast and prices" options={TABS} value={tab} onChange={(value) => set({ tab: value === 'rooms' ? null : value })}>
        {tab === 'rooms' && <RoomsTab days={days} lengthControl={lengthControl} isOwner={isOwner} onOpenDay={openDay} />}
        {tab === 'prices' && <PricesTab days={days} lengthControl={lengthControl} isOwner={isOwner} onOpenDay={openDay} />}
        {tab === 'events' && <EventsTab today={today} />}
        {tab === 'rules' && <RoomTypesTab currency={currency} />}
      </Tabs>
      {isDay(day) && day >= today && <DayPanel date={day} today={today} days={reach} isOwner={isOwner} onMove={openDay} onClose={() => set({ day: null })} />}
    </>
  )
}
