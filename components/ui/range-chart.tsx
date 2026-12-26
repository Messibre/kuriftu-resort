'use client'
import { useCallback, useId, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { niceTicks, runs } from '@/lib/chart'
import { formatDay, formatEthiopian } from '@/lib/dates'
import { SourceMark, type Source } from './labels'
import { SegmentedControl } from './choice'
import { Table } from './table'

export type ChartPoint = {
  date: string
  /** null makes a gap */
  value: number | null
  lower?: number | null
  upper?: number | null
  source: Source
  /** Extra words for this day, like an event or a holiday. */
  note?: string
}
type RangeChartProps = {
  /** What the chart shows, for example "Expected rooms". */
  title: string
  points: ChartPoint[]
  /** Turns a number into text with its unit, for example rooms or percent from lib/format. */
  format: (value: number | null) => string
  capacity?: { value: number; label: string } | null
  /** What the notes are, for example "Event or holiday". Days with a note then get a mark on the bottom line. */
  noteLabel?: string
}

const LEFT = 40
const RIGHT = 10
const TOP = 14
const BOTTOM = 26
const NOTE_MARK = 'M0,-10L5,0H-5Z'
const tickText = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const LEGEND = { actual: 'Actual', forecast: 'Forecast', manager: 'Set by manager' }

export function RangeChart({ title, points, format, capacity, noteLabel }: RangeChartProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const [width, setWidth] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const readoutId = useId()

  const measure = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const index = Math.min(chosen ?? 0, points.length - 1)
  const active = points[index]
  if (!active) return null

  const range = (point: ChartPoint) => (point.lower != null && point.upper != null ? `${format(point.lower)} to ${format(point.upper)}` : null)
  const say = (point: ChartPoint) =>
    [
      formatDay(point.date),
      `${format(point.value)}${point.value === null ? '' : ` (${LEGEND[point.source].toLowerCase()})`}`,
      range(point) && `likely ${range(point)}`,
      point.note,
    ].filter(Boolean).join(', ')

  const height = width < 520 ? 220 : 280
  const plotWidth = Math.max(width - LEFT - RIGHT, 1)
  const plotHeight = height - TOP - BOTTOM
  const ticks = niceTicks(Math.max(capacity?.value ?? 0, ...points.flatMap((point) => [point.value ?? 0, point.upper ?? 0])))
  const max = ticks.at(-1)!
  const x = (at: number) => LEFT + (points.length === 1 ? plotWidth / 2 : (at / (points.length - 1)) * plotWidth)
  const y = (value: number) => TOP + plotHeight - (value / max) * plotHeight
  const gap = points.length > 1 ? plotWidth / (points.length - 1) : plotWidth
  const every = Math.max(1, Math.ceil(78 / gap))

  const band = runs(points, (point) => point.lower != null && point.upper != null).map((run) =>
    // A single day with a range still needs some width to be seen.
    run.length === 1
      ? `M${x(run[0]!.index) - 3},${y(run[0]!.item.upper!)}h6V${y(run[0]!.item.lower!)}h-6Z`
      : `M${run.map(({ item, index: at }) => `${x(at)},${y(item.upper!)}`).join('L')}L${[...run].reverse().map(({ item, index: at }) => `${x(at)},${y(item.lower!)}`).join('L')}Z`,
  )
  const lines = runs(points, (point) => point.value !== null).flatMap((run) =>
    run.slice(1).map(({ item, index: at }) => {
      const before = points[at - 1]!
      return { at, d: `M${x(at - 1)},${y(before.value!)}L${x(at)},${y(item.value!)}`, actual: item.source === 'actual' && before.source === 'actual' }
    }),
  )
  const used = (['actual', 'forecast', 'manager'] as const).filter((source) => points.some((point) => point.source === source && point.value !== null))

  const onKey = (event: KeyboardEvent) => {
    const to = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, PageUp: index + 7, PageDown: index - 7, Home: 0, End: points.length - 1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    setChosen(Math.max(0, Math.min(points.length - 1, to)))
  }
  const onPoint = (event: PointerEvent<HTMLDivElement>) => {
    const from = event.currentTarget.getBoundingClientRect().left
    setChosen(Math.max(0, Math.min(points.length - 1, Math.round((event.clientX - from - LEFT) / gap))))
  }

  return (
    <figure>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-small">
          {used.map((source) => (
            <li key={source} className="flex items-center gap-1.5">
              <SourceMark source={source} /> {LEGEND[source]}
            </li>
          ))}
          {band.length > 0 && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="h-3 w-5 bg-lake/20" /> Likely range
            </li>
          )}
          {noteLabel && points.some((point) => point.note) && (
            <li className="flex items-center gap-1.5">
              <svg aria-hidden viewBox="0 0 12 12" className="size-3"><path d={NOTE_MARK} transform="translate(6 11)" className="fill-ink" /></svg> {noteLabel}
            </li>
          )}
        </ul>
        <SegmentedControl
          label={`${title}: how to show it`}
          value={view}
          onChange={setView}
          options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Show as table' }]}
        />
      </div>

      {view === 'table' ? (
        <Table
          caption={title}
          rows={points}
          rowKey={(point) => point.date}
          columns={[
            { key: 'date', header: 'Day', render: (point) => <>{formatDay(point.date)}<span className="block text-small font-normal text-ink-soft">{formatEthiopian(point.date)}</span></> },
            { key: 'value', header: title, align: 'right', render: (point) => format(point.value) },
            ...(band.length > 0 ? [{ key: 'range', header: 'Likely range', align: 'right' as const, render: (point: ChartPoint) => range(point) ?? 'No range' }] : []),
            { key: 'source', header: 'Source', render: (point) => (point.value === null ? 'No data' : LEGEND[point.source]) },
            ...(points.some((point) => point.note) ? [{ key: 'note', header: noteLabel ?? 'Note', render: (point: ChartPoint) => point.note ?? '' }] : []),
          ]}
        />
      ) : (
        <>
          <p id={readoutId} className="figures min-h-12 text-small sm:min-h-6">
            <span className="font-semibold">{formatDay(active.date)}: {format(active.value)}</span>
            {active.value !== null && ` ${LEGEND[active.source].toLowerCase()}`}
            {range(active) && `, likely ${range(active)}`}
            {active.note && `. ${active.note}`}
          </p>
          <div
            ref={measure}
            role="slider"
            tabIndex={0}
            aria-label={`${title}, day by day. Use the arrow keys.`}
            aria-valuemin={1}
            aria-valuemax={points.length}
            aria-valuenow={index + 1}
            aria-valuetext={say(active)}
            className="touch-pan-y"
            onKeyDown={onKey}
            onPointerMove={onPoint}
            onPointerDown={onPoint}
          >
            <svg aria-hidden width={width || '100%'} height={height} className="block max-w-full">
              {width > 0 && (
                <>
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} className={tick === 0 ? 'stroke-ink' : 'stroke-line'} />
                      <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end" className="figures fill-ink-soft text-label">{tick < 10_000 ? tick.toLocaleString('en-US') : tickText.format(tick)}</text>
                    </g>
                  ))}
                  {points.map((point, at) =>
                    at % every === 0 && (
                      <text key={point.date} x={x(at)} y={height - 6} textAnchor={at === 0 ? 'start' : x(at) > width - 40 ? 'end' : 'middle'} className="fill-ink-soft text-label">
                        {formatDay(point.date, 'short')}
                      </text>
                    ),
                  )}
                  {band.map((d) => <path key={d} d={d} className="fill-lake/20" />)}
                  {capacity && (
                    <g>
                      <line x1={LEFT} x2={width - RIGHT} y1={y(capacity.value)} y2={y(capacity.value)} className="stroke-ink-soft" strokeDasharray="6 4" />
                      <text x={width - RIGHT} y={y(capacity.value) - 5} textAnchor="end" className="fill-ink text-label">{capacity.label}</text>
                    </g>
                  )}
                  <line x1={x(index)} x2={x(index)} y1={TOP} y2={TOP + plotHeight} className={chosen === null ? 'stroke-transparent' : 'stroke-ink'} />
                  {noteLabel && points.map((point, at) => point.note && (
                    <path key={point.date} d={NOTE_MARK} transform={`translate(${x(at)} ${y(0)})`} className="fill-ink stroke-paper" />
                  ))}
                  {lines.map((line) => <path key={line.at} d={line.d} className={line.actual ? 'stroke-ink' : 'stroke-lake'} strokeWidth="2" strokeLinecap="round" />)}
                  {points.map((point, at) => {
                    if (point.value === null || (gap < 14 && point.source !== 'manager' && at !== index && points.length > 1)) return null
                    const size = at === index && chosen !== null ? 5.5 : 4
                    return point.source === 'manager' ? (
                      <rect key={point.date} x={x(at) - size - 0.5} y={y(point.value) - size - 0.5} width={size * 2 + 1} height={size * 2 + 1} className="fill-lake stroke-paper" strokeWidth="2" />
                    ) : (
                      <circle key={point.date} cx={x(at)} cy={y(point.value)} r={size} strokeWidth="2" className={point.source === 'actual' ? 'fill-ink stroke-paper' : 'fill-sheet stroke-lake'} />
                    )
                  })}
                </>
              )}
            </svg>
          </div>
        </>
      )}
      <figcaption className="sr-only">{title}</figcaption>
    </figure>
  )
}
