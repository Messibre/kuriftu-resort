'use client'
import { useState, type ReactNode } from 'react'
import { Field, Select } from '@/components/ui/field'
import { RangePicker } from '@/components/ui/range'
import type { DateRange } from '@/lib/api/types'
import { addDays, formatEthiopian, formatRange } from '@/lib/dates'

const LENGTHS = ['7', '30', '90'] as const
export type PeriodLength = (typeof LENGTHS)[number]

export const lastDays = (today: string, length: PeriodLength): DateRange => ({ start_date: addDays(today, 1 - Number(length)), end_date: today })

type Props = { today: string; start: PeriodLength; range: DateRange; onChange: (range: DateRange) => void; children?: ReactNode }

/** Filters above a list of things that already happened: the last days or two dates, and the page's own filters next to it. */
export function PeriodFilter({ today, start, range, onChange, children }: Props) {
  const [choice, setChoice] = useState<string>(start)
  return (
    <div className="mb-6 space-y-3">
      <div className="grid gap-x-4 gap-y-3 min-[22rem]:grid-cols-2 md:max-w-3xl md:grid-cols-3">
        <Field label="Dates">
          <Select
            value={choice}
            onChange={(value) => {
              setChoice(value)
              const length = LENGTHS.find((item) => item === value)
              if (length) onChange(lastDays(today, length))
            }}
            options={[...LENGTHS.map((value) => ({ value, label: `Last ${value} days` })), { value: 'other', label: 'Other dates' }]}
          />
        </Field>
        {children}
      </div>
      {choice === 'other' && <RangePicker value={range} onChange={onChange} max={today} />}
      <p className="text-small text-ink-soft">
        {formatRange(range.start_date, range.end_date)} · {formatEthiopian(range.start_date)} to {formatEthiopian(range.end_date)}
      </p>
    </div>
  )
}
