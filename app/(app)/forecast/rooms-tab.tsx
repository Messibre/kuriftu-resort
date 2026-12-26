'use client'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { SourceMark } from '@/components/ui/labels'
import { Notice } from '@/components/ui/notice'
import { Columns, Section } from '@/components/ui/page'
import { ExportMenu } from '@/components/ui/range'
import { RangeChart } from '@/components/ui/range-chart'
import { EmptyState, QueryView } from '@/components/ui/states'
import { useForecast } from '@/lib/api/forecast'
import type { Forecast, ForecastDay, ModelInfo } from '@/lib/api/types'
import { cx } from '@/lib/cx'
import { addDays, formatDay, formatEthiopian, formatRange, formatTimestamp, startOfWeek } from '@/lib/dates'
import { DEMAND_NAMES, count, number, percent, rooms, share } from '@/lib/format'
import { MissingSetup } from './missing-setup'

type Props = { days: number; lengthControl: ReactNode; isOwner: boolean; onOpenDay: (date: string) => void }

export function RoomsTab({ days, lengthControl, isOwner, onOpenDay }: Props) {
  const query = useForecast(days)
  return (
    <>
      <div className="mb-6">{lengthControl}</div>
      <QueryView query={query}>
        {(data) => {
          const last = data.days.at(-1)
          if (!last) {
            return (
              <>
                <MissingSetup missing={data.missing} isOwner={isOwner} />
                <EmptyState title="No forecast yet">
                  {data.model ? 'The forecast does not cover these days. It must be made again.' : 'The expected rooms show here after the forecast is made for the first time.'}
                </EmptyState>
              </>
            )
          }
          return (
            <>
              <MissingSetup missing={data.missing} isOwner={isOwner} />
              {data.days.length < days && (
                <div className="mb-6">
                  <Notice tone="warn">The forecast ends on {formatDay(last.date)}. There is nothing after that day yet.</Notice>
                </div>
              )}
              <Section title={`Expected rooms, ${formatRange(data.today, last.date)}`}>
                <RangeChart
                  title="Expected rooms"
                  format={rooms}
                  noteLabel="Event or holiday"
                  capacity={data.total_rooms === null ? null : { value: data.total_rooms, label: `All ${rooms(data.total_rooms)}` }}
                  points={data.days.map((day) => ({ date: day.date, value: day.rooms, lower: day.lower, upper: day.upper, source: day.source, note: dayNotes(day).join('. ') || undefined }))}
                />
              </Section>
              <Section title="Day by day" note="Open a day to change the expected rooms or its prices.">
                <DayList days={data.days} onOpen={onOpenDay} />
              </Section>
              <Columns>
                <DemandWords data={data} isOwner={isOwner} />
                {data.model && <Model model={data.model} />}
              </Columns>
              <Section title="Download" note={`The forecast for ${formatRange(data.today, addDays(data.today, days - 1))}`}>
                <ExportMenu kind="forecast" range={{ start_date: data.today, end_date: addDays(data.today, days - 1) }} />
              </Section>
            </>
          )
        }}
      </QueryView>
    </>
  )
}

export const dayNotes = (day: ForecastDay) => [
  ...(day.holiday ? [`${day.holiday.name}${day.holiday.tentative ? ' (tentative, the date may move)' : ''}`] : []),
  ...day.events,
]

function DayList({ days, onOpen }: { days: ForecastDay[]; onOpen: (date: string) => void }) {
  const most = Math.max(1, ...days.map((day) => day.rooms))
  const weeks = [...new Set(days.map((day) => startOfWeek(day.date)))]
  return weeks.map((week) => (
    <div key={week} className="mt-6 first:mt-0">
      <h3 className="border-b border-ink pb-1.5 text-small">Week of {formatDay(week, 'short')}</h3>
      <ul>
        {days.filter((day) => startOfWeek(day.date) === week).map((day) => {
          const notes = dayNotes(day)
          return (
            <li key={day.date} className="border-b border-line">
              <button
                type="button"
                aria-haspopup="dialog"
                className="-mx-3 grid w-[calc(100%+1.5rem)] grid-cols-[6.5rem_minmax(0,1fr)_1.25rem] items-center gap-x-4 rounded px-3 py-2.5 text-left hover:bg-sand md:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1.2fr)_1.25rem]"
                onClick={() => onOpen(day.date)}
              >
                <span>
                  <span className="block font-semibold">{formatDay(day.date, 'day')}</span>
                  <span className="block text-label text-ink-soft">{formatEthiopian(day.date, false)}</span>
                </span>
                <span className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[3.5rem_minmax(0,1fr)_5.5rem]">
                  <span className="figures text-section font-semibold">{day.occupancy_pct === null ? Math.round(day.rooms) : percent(day.occupancy_pct)}</span>
                  <svg aria-hidden viewBox="0 0 100 10" preserveAspectRatio="none" className="order-last col-span-2 h-1.5 w-full sm:order-none sm:col-span-1 sm:h-2.5">
                    <rect width="100" height="10" className="fill-sand" />
                    <rect width={Math.min(100, day.occupancy_pct ?? (day.rooms / most) * 100)} height="10" className={day.demand === 'high' ? 'fill-lake' : 'fill-lake/50'} />
                  </svg>
                  <span className="figures text-right text-small">
                    {rooms(day.rooms)}
                    {day.demand && <span className={cx('block', day.demand === 'high' ? 'font-bold' : 'text-ink-soft')}>{DEMAND_NAMES[day.demand]}</span>}
                  </span>
                </span>
                <span className="col-span-2 min-w-0 text-small max-md:row-start-2 md:col-span-1">
                  {day.source === 'manager' && (
                    <span className="mt-1 flex items-center gap-1.5 md:mt-0">
                      <SourceMark source="manager" /> Set by manager
                    </span>
                  )}
                  {notes.map((note) => <span key={note} className="mt-1 block md:mt-0">{note}</span>)}
                </span>
                <ChevronRight aria-hidden className="size-5 text-lake max-md:row-start-1 max-md:col-start-3" />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  ))
}

function DemandWords({ data: { thresholds, total_rooms }, isOwner }: { data: Forecast; isOwner: boolean }) {
  const { low, peak } = thresholds
  const words = [
    [DEMAND_NAMES.low, `below ${low}% of rooms`],
    [DEMAND_NAMES.medium, `from ${low}% to below ${peak}%`],
    [DEMAND_NAMES.high, `${peak}% or more`],
  ] as const
  return (
    <Section title="What quiet and busy mean">
      <dl>
        {words.map(([word, meaning]) => (
          <div key={word} className="flex justify-between gap-4 border-b border-line py-2">
            <dt className="font-semibold">{word}</dt>
            <dd className="figures">{meaning}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-small text-ink-soft">
        {total_rooms === null ? 'These words show when the number of rooms is set.' : `Counted from ${rooms(total_rooms)}.`} {isOwner ? 'You' : 'The owner'} can change these limits in Settings.
      </p>
    </Section>
  )
}

function Model({ model }: { model: ModelInfo }) {
  const { metrics } = model
  const better = metrics.mae < metrics.baseline_mae
  return (
    <Section title="How good is this forecast">
      {metrics.data_is_invented && (
        <div className="mb-4">
          <Notice tone="warn">This forecast was made from invented practice data. Do not use it for real decisions.</Notice>
        </div>
      )}
      <p>
        In tests on past days it was wrong by {number(metrics.mae)} rooms a day on average ({share(metrics.wape)}). A simple guess, “{metrics.baseline_name}”, was wrong by{' '}
        {number(metrics.baseline_mae)} rooms ({share(metrics.baseline_wape)}).
      </p>
      {!better && <p className="mt-2 font-semibold text-warn">The forecast is not better than the simple guess. Use your own knowledge first.</p>}
      <p className="mt-2">The real number was inside the likely range on {share(metrics.coverage)} of the test days.</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-small">
        <dt className="text-ink-soft">Made on</dt>
        <dd>{formatTimestamp(model.trained_at)}</dd>
        <dt className="text-ink-soft">Learned from</dt>
        <dd>{count(model.row_count, 'day')}, {formatRange(model.data_from, model.data_to)}</dd>
        <dt className="text-ink-soft">Version</dt>
        <dd className="min-w-0 break-all">{model.version}</dd>
      </dl>
    </Section>
  )
}
