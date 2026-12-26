'use client'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { download } from '@/lib/api/client'
import type { DateRange, ExportKind } from '@/lib/api/types'
import { daysBetween, isDay } from '@/lib/dates'
import { Button } from './button'
import { DateInput, Field } from './field'
import { Notice } from './notice'
import { useToast } from './toast'
import { errorMessage } from '@/lib/api/client'

const MAX_DAYS = 400

type RangePickerProps = { value: DateRange; onChange: (range: DateRange) => void; max?: string; min?: string }
/** Two dates and a button. The page changes only after "Show", so half-typed dates load nothing. */
export function RangePicker({ value, onChange, min, max }: RangePickerProps) {
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  if (seen.start_date !== value.start_date || seen.end_date !== value.end_date) {
    setSeen(value)
    setDraft(value)
  }
  const complete = isDay(draft.start_date) && isDay(draft.end_date)
  const problem = !complete
    ? 'Choose both dates.'
    : draft.end_date < draft.start_date
      ? 'The last day must be after the first day.'
      : daysBetween(draft.start_date, draft.end_date) >= MAX_DAYS
        ? `Choose ${MAX_DAYS} days or fewer.`
        : null
  const [tried, setTried] = useState(false)
  return (
    <form
      noValidate
      className="flex flex-wrap items-start gap-x-4 gap-y-2"
      onSubmit={(event) => {
        event.preventDefault()
        setTried(true)
        if (!problem) onChange(draft)
      }}
    >
      <Field label="From">
        <DateInput min={min} max={max} value={draft.start_date} onChange={(start_date) => setDraft({ ...draft, start_date })} />
      </Field>
      <Field label="To" error={tried ? problem : null}>
        <DateInput min={min} max={max} value={draft.end_date} onChange={(end_date) => setDraft({ ...draft, end_date })} />
      </Field>
      <div className="self-start pt-7">
        <Button type="submit">Show</Button>
      </div>
    </form>
  )
}

/** Downloads the data of this page. It says "downloaded" only when a file really came. */
export function ExportMenu({ kind, range }: { kind: ExportKind; range: DateRange }) {
  const done = useToast()
  const get = useMutation({
    mutationFn: (format: 'csv' | 'pdf') => download(`/exports/${kind}`, { ...range, format }, `${kind}-${range.start_date}-to-${range.end_date}.${format}`),
    onSuccess: (name) => done(`Downloaded ${name}.`),
  })
  return (
    <div>
      <div role="group" aria-label="Download" className="flex flex-wrap gap-2">
        {(['csv', 'pdf'] as const).map((format) => (
          <Button key={format} size="small" busy={get.isPending && get.variables === format} busyText="Getting the file…" disabled={get.isPending && get.variables !== format} onClick={() => get.mutate(format)}>
            {format === 'csv' ? 'Download for Excel (CSV)' : 'Download PDF'}
          </Button>
        ))}
      </div>
      {get.isError && (
        <div className="mt-2">
          <Notice tone="error" title="No file was downloaded">{errorMessage(get.error)}</Notice>
        </div>
      )}
    </div>
  )
}
