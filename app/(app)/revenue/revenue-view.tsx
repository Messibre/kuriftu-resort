'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/choice'
import { Field, Select } from '@/components/ui/field'
import { SourceLabel } from '@/components/ui/labels'
import { SetupNotice } from '@/components/ui/notice'
import { Columns, Figure, PageHeader, Section } from '@/components/ui/page'
import { ExportMenu, RangePicker } from '@/components/ui/range'
import { RangeChart } from '@/components/ui/range-chart'
import { QueryView } from '@/components/ui/states'
import { Table } from '@/components/ui/table'
import { useForecast } from '@/lib/api/forecast'
import { useRevenue } from '@/lib/api/revenue'
import type { DateRange, Revenue, RevenueDay } from '@/lib/api/types'
import { daysBetween, formatDay, formatEthiopian, formatRange } from '@/lib/dates'
import { count, money, number, percent, rooms } from '@/lib/format'
import { useAddress } from '@/lib/use-address'
import { EditRooms, MissingRooms } from './enter-rooms'
import { forecastMiss, madeOn, missingDays, presetOf, presetRange, readRange, type Preset } from './revenue'

const CHOICES = [
  { value: 'last7', label: 'Last 7 days' },
  { value: 'last30', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
  { value: 'next30', label: 'Next 30 days' },
  { value: 'other', label: 'Other dates' },
] as const

export function RevenueView({ today, isOwner }: { today: string; isOwner: boolean }) {
  const { params, set } = useAddress()
  const range = readRange(params.get('start_date'), params.get('end_date'), today)
  const preset = presetOf(range, today)
  const [picking, setPicking] = useState(false)
  const query = useRevenue(range)
  const show = ({ start_date, end_date }: DateRange) => set({ start_date, end_date })
  const choose = (value: Preset | 'other') => {
    setPicking(value === 'other')
    if (value !== 'other') show(presetRange(value, today))
  }
  const other = picking || !preset
  return (
    <>
      <PageHeader title="Revenue" intro="What the rooms earned, and what the coming days should bring. The two are never added together." />
      <div className="mb-8 space-y-4">
        <div className="max-md:hidden">
          <SegmentedControl label="Dates" options={CHOICES} value={other ? 'other' : preset} onChange={choose} />
        </div>
        <div className="md:hidden">
          <Field label="Dates">
            <Select options={[...CHOICES]} value={other ? 'other' : preset} onChange={(value) => choose(value as Preset | 'other')} />
          </Field>
        </div>
        {other && <RangePicker value={range} onChange={show} />}
      </div>
      <QueryView query={query}>{(data) => <Results data={data} isOwner={isOwner} />}</QueryView>
    </>
  )
}

function Results({ data, isOwner }: { data: Revenue; isOwner: boolean }) {
  const range = { start_date: data.start_date, end_date: data.end_date }
  const [editing, setEditing] = useState<string | null>(null)
  // The revenue answer does not say which rooms a manager set, but the forecast does.
  const forecast = useForecast(Math.max(1, Math.min(365, daysBetween(data.today, data.end_date) + 1)))
  const byManager: ReadonlySet<string> = new Set(forecast.data?.days.filter((day) => day.source === 'manager').map((day) => day.date))
  return (
    <>
      {data.missing.length > 0 && <div className="mb-8"><SetupNotice missing={data.missing} canFix={isOwner} /></div>}
      {data.start_date < data.today && (
        <MissingRooms
          days={missingDays(data.days, data.today)}
          totalRooms={data.total_rooms}
          currency={data.currency}
        />
      )}
      <Totals data={data} byManager={byManager} />
      <Chart key={`${data.start_date} ${data.end_date}`} data={data} byManager={byManager} />
      <Section title="Day by day" note={formatRange(data.start_date, data.end_date)}>
        <DayTable key={`${data.start_date} ${data.end_date}`} data={data} byManager={byManager} onEdit={setEditing} />
      </Section>
      <Section title="Was the forecast right?" note="Compares real rooms with the forecast that was saved before each day.">
        <Accuracy data={data} />
      </Section>
      <Section title="Download" note={`Actual rooms sold and average rate, ${formatRange(data.start_date, data.end_date)}. Forecast numbers are not in this file.`}>
        <ExportMenu kind="occupancy" range={range} />
      </Section>
      {editing && <EditRooms day={data.days.find((day) => day.date === editing)!} totalRooms={data.total_rooms} currency={data.currency} onClose={() => setEditing(null)} />}
    </>
  )
}

type Shared = { data: Revenue; byManager: ReadonlySet<string> }
const sourceOf = (day: RevenueDay, byManager: ReadonlySet<string>) => (day.kind === 'actual' ? 'actual' : byManager.has(day.date) ? 'manager' : 'forecast')

function Totals({ data: { actual, forecast, labour, currency, days, start_date, end_date }, byManager }: Shared) {
  const manual = days.filter((day) => sourceOf(day, byManager) === 'manager').length
  const reach = (kind: RevenueDay['kind']) => {
    const dates = days.filter((day) => day.kind === kind).map((day) => day.date)
    return dates.length ? `${count(dates.length, 'day')}, ${formatRange(dates[0]!, dates.at(-1)!)}` : null
  }
  return (
    <>
      <Columns>
        <Section title="Actual revenue">
          {actual.days === 0 ? (
            <p>There are no real numbers for these dates yet.</p>
          ) : (
            <>
              <p className="figures text-figure font-semibold">{money(actual.revenue, currency, 'No rate entered')}</p>
              <p className="mt-1.5"><SourceLabel source="actual"><span>for {reach('actual')}</span></SourceLabel></p>
              {actual.days_without_rate > 0 && (
                <p className="mt-2 font-semibold text-warn">{count(actual.days_without_rate, 'day has', 'days have')} no average rate and {actual.days_without_rate === 1 ? 'is' : 'are'} not in this amount.</p>
              )}
              <Facts
                items={[
                  ['Rooms sold', rooms(actual.rooms_sold)],
                  ['Average rate for a sold room', money(actual.average_rate, currency, 'No rate entered')],
                  ['Rooms filled', percent(actual.occupancy_pct, 'Number of rooms not set')],
                  ['Revenue for every room of the resort', money(actual.revpar, currency, 'Not known yet')],
                ]}
              />
            </>
          )}
        </Section>
        <Section title="Forecast revenue">
          {forecast.days === 0 ? (
            <p>There is no forecast in these dates. Choose “Next 30 days” to see it.</p>
          ) : (
            <>
              <p className="figures text-figure font-semibold">{money(forecast.revenue, currency, 'No approved prices')}</p>
              <p className="mt-1.5"><SourceLabel source="forecast"><span>for {reach('forecast')}</span></SourceLabel></p>
              {forecast.days_without_price > 0 && (
                <p className="mt-2">
                  {count(forecast.days_without_price, 'day has', 'days have')} no approved price and {forecast.days_without_price === 1 ? 'is' : 'are'} not in this amount.{' '}
                  <Link prefetch={false} href="/forecast?tab=prices&days=30" className="link inline-block py-1">Approve prices</Link>
                </p>
              )}
              <Facts
                items={[
                  ['Expected rooms', rooms(forecast.rooms)],
                  ['Average approved price', money(forecast.average_rate, currency, 'No approved prices')],
                  ['Rooms filled', percent(forecast.occupancy_pct, 'Number of rooms not set')],
                ]}
              />
              <p className="mt-2 text-small text-ink-soft">Expected rooms multiplied by the average approved price of each day.{manual > 0 && ` On ${count(manual, 'day')} a manager set the rooms.`}</p>
            </>
          )}
        </Section>
      </Columns>
      <p className="mt-6 border-t border-line pt-4">
        <span className="font-semibold">Planned staff cost:</span> {money(labour.planned_cost, currency, 'Not known')} for {formatRange(start_date, end_date)}.{' '}
        {labour.message && <span className="text-ink-soft">{labour.message}</span>}
      </p>
    </>
  )
}

const Facts = ({ items }: { items: [string, string][] }) => (
  <dl className="mt-4">
    {items.map(([name, value]) => (
      <div key={name} className="flex justify-between gap-4 border-b border-line py-2">
        <dt>{name}</dt>
        <dd className="figures shrink-0 text-right font-semibold">{value}</dd>
      </div>
    ))}
  </dl>
)

function Chart({ data, byManager }: Shared) {
  const [what, setWhat] = useState<'revenue' | 'rooms'>('revenue')
  const isRevenue = what === 'revenue'
  return (
    <Section
      title={isRevenue ? 'Revenue for each day' : 'Rooms for each day'}
      actions={<SegmentedControl label="What the chart shows" value={what} onChange={setWhat} options={[{ value: 'revenue', label: 'Revenue' }, { value: 'rooms', label: 'Rooms' }]} />}
    >
      {isRevenue && data.days.every((day) => day.revenue === null) ? (
        <p>There is no revenue to draw for these dates. Enter rooms and rates for past days, or approve prices for coming days.</p>
      ) : (
        <RangeChart
          title={isRevenue ? 'Revenue' : 'Rooms'}
          format={isRevenue ? (value) => money(value, data.currency, 'Not known') : rooms}
          capacity={isRevenue || data.total_rooms === null ? null : { value: data.total_rooms, label: `All ${rooms(data.total_rooms)}` }}
          points={data.days.map((day) => ({
            date: day.date,
            value: isRevenue ? day.revenue : day.rooms,
            source: sourceOf(day, byManager),
            note: !isRevenue && day.kind === 'actual' && day.forecast_before !== null ? `Forecast before that day: ${rooms(day.forecast_before)}` : undefined,
          }))}
        />
      )}
    </Section>
  )
}

const STEP = 31

function DayTable({ data, byManager, onEdit }: Shared & { onEdit: (date: string) => void }) {
  const [shown, setShown] = useState(STEP)
  const { currency, days, today } = data
  return (
    <>
      <Table
        caption="Revenue day by day"
        rows={days.slice(0, shown)}
        rowKey={(day) => day.date}
        columns={[
          { key: 'date', header: 'Day', render: (day) => <>{formatDay(day.date, 'day')}<span className="block text-small font-normal text-ink-soft">{formatEthiopian(day.date, false)}</span></> },
          { key: 'kind', header: 'Source', render: (day) => (day.kind === 'none' ? <span className="text-ink-soft">Nothing entered</span> : <SourceLabel source={sourceOf(day, byManager)} />) },
          { key: 'rooms', header: 'Rooms', align: 'right', render: (day) => <>{rooms(day.rooms)}{day.occupancy_pct !== null && <span className="text-small text-ink-soft md:block"> {percent(day.occupancy_pct)}</span>}</> },
          { key: 'rate', header: 'Average rate', align: 'right', render: (day) => money(day.average_rate, currency, day.kind === 'forecast' ? 'Not approved' : day.kind === 'actual' ? 'Not entered' : 'No data') },
          { key: 'revenue', header: 'Revenue', align: 'right', render: (day) => <span className="font-semibold">{money(day.revenue, currency, 'Not known')}</span> },
          {
            key: 'before', header: 'Forecast before the day', align: 'right',
            render: (day) =>
              day.forecast_before === null ? <span className="text-ink-soft">None saved</span> : (
                <>
                  {rooms(day.forecast_before)}
                  <span className="block text-small text-ink-soft">{[forecastMiss(day), madeOn(day)].filter(Boolean).join(', ')}</span>
                </>
              ),
          },
          {
            key: 'edit', header: 'Enter or change', bare: true, align: 'right',
            render: (day) => day.date <= today && (
              <Button size="small" aria-label={`${day.kind === 'actual' ? 'Change' : 'Enter'} rooms sold, ${formatDay(day.date, 'day')}`} onClick={() => onEdit(day.date)}>
                {day.kind === 'actual' ? 'Change' : 'Enter'}
              </Button>
            ),
          },
        ]}
      />
      {shown < days.length && (
        <div className="mt-4">
          <Button onClick={() => setShown(shown + STEP)}>Show {Math.min(STEP, days.length - shown)} more of {days.length} days</Button>
        </div>
      )}
    </>
  )
}

function Accuracy({ data: { accuracy } }: { data: Revenue }) {
  if (accuracy.status === 'not_enough_data') {
    return (
      <>
        <p className="font-semibold">Not enough data yet</p>
        <p>
          {count(accuracy.days, 'day', 'days')} of these dates {accuracy.days === 1 ? 'has' : 'have'} both a real number and an earlier forecast. {accuracy.needed_days} are needed. Try more dates.
        </p>
      </>
    )
  }
  return (
    <Figure label="Average mistake for one day" value={`${number(accuracy.mae)} rooms`}>
      {percent(accuracy.wape)} of the rooms sold. Counted over {count(accuracy.days, 'day')} in these dates.
    </Figure>
  )
}
