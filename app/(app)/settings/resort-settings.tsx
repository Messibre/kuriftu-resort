'use client'
import { useState } from 'react'
import { FieldGroup, FormDialog } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, NumberInput, Select } from '@/components/ui/field'
import { StatusText } from '@/components/ui/labels'
import { Section } from '@/components/ui/page'
import { QueryView } from '@/components/ui/states'
import { useToast } from '@/components/ui/toast'
import { fieldErrors } from '@/lib/api/client'
import { useSaveSettings, useSettings } from '@/lib/api/settings'
import type { Setting, SettingKey } from '@/lib/api/types'
import { actorName } from '@/lib/audit-text'
import { formatTimestamp } from '@/lib/dates'
import { count, readNumber, type NumberRules } from '@/lib/format'
import { numberOf, WEEKDAYS } from './rules'

type Row = {
  title: string
  keys: SettingKey[]
  show: (settings: Setting[]) => string
  /** What the number does, in one sentence. */
  effect: string
  /** What happens before the owner confirmed it. */
  until: string
  warning?: string
}

const STANDARD = 'Until you save it, the standard value is used. It may be another one.'
const daysOf = (settings: Setting[]) => {
  const value = settings.find((item) => item.key === 'weekend_days')?.value
  return Array.isArray(value) ? value.map(String) : []
}
const limit = (settings: Setting[], key: SettingKey) => {
  const percent = numberOf(settings, key)
  const total = settings.find((item) => item.key === 'total_rooms' && item.confirmed) && numberOf(settings, 'total_rooms')
  return `${percent}%${total && percent !== null ? ` (${count(Math.ceil((total * percent) / 100), 'room')})` : ''}`
}

const ROWS: Row[] = [
  {
    title: 'Number of rooms',
    keys: ['total_rooms'],
    show: (settings) => { const rooms = numberOf(settings, 'total_rooms'); return rooms === null ? 'Not set' : count(rooms, 'room') },
    effect: 'Used to work out how full the resort is, which days are busy, and the suggested prices. No forecast can be higher.',
    until: 'It is not used anywhere until you check and save it.',
  },
  {
    title: 'Busy and quiet days',
    keys: ['peak_demand_threshold', 'low_demand_threshold'],
    show: (settings) => `Busy from ${limit(settings, 'peak_demand_threshold')}, quiet below ${limit(settings, 'low_demand_threshold')}`,
    effect: 'Decides which days are called busy, normal or quiet, and which part of the price rules is used.',
    until: STANDARD,
  },
  {
    title: 'Weekend days',
    keys: ['weekend_days'],
    show: (settings) => daysOf(settings).join(', ') || 'None',
    effect: 'The weekend part of the price rules is used on these days.',
    until: STANDARD,
  },
  {
    title: 'Currency',
    keys: ['default_currency'],
    show: (settings) => String(settings.find((item) => item.key === 'default_currency')?.value ?? 'Not set'),
    effect: 'Written next to every price, rate and pay.',
    until: STANDARD,
    warning: 'This changes only the name of the currency. Prices, rates and pay keep the same numbers. Nothing is converted.',
  },
  {
    title: 'Days to forecast',
    keys: ['forecast_horizon_days'],
    show: (settings) => { const days = numberOf(settings, 'forecast_horizon_days'); return days === null ? 'Not set' : count(days, 'day') },
    effect: 'Kept for later. The forecast page does not read it yet. You choose the number of days there.',
    until: 'It has no effect yet.',
  },
]

export function ResortSettings() {
  const query = useSettings()
  const [editing, setEditing] = useState<Row | null>(null)
  return (
    <Section title="The resort">
      <QueryView query={query}>
        {({ settings }) => (
          <>
            <ul className="-mt-4">
              {ROWS.map((row) => <SettingRow key={row.title} row={row} settings={settings} onEdit={() => setEditing(row)} />)}
            </ul>
            {editing && <SettingForm row={editing} settings={settings} onClose={() => setEditing(null)} />}
          </>
        )}
      </QueryView>
    </Section>
  )
}

function SettingRow({ row, settings, onEdit }: { row: Row; settings: Setting[]; onEdit: () => void }) {
  const own = settings.filter((item) => row.keys.includes(item.key))
  const confirmed = own.every((item) => item.confirmed)
  const missing = own.some((item) => item.value === null)
  const saved = own.map((item) => item.updated_at).filter((at) => at !== null).sort().at(-1)
  const by = own.find((item) => item.updated_at === saved)?.updated_by
  return (
    <li className="grid gap-x-8 gap-y-2 border-b border-line py-4 last:border-0 md:grid-cols-[minmax(0,1fr)_auto]">
      <div>
        <h3 className="text-base font-normal text-ink-soft">{row.title}</h3>
        <p className="figures text-section font-semibold">{row.show(settings)}</p>
        {!confirmed && (
          <p className="mt-1 text-small">
            <StatusText status="warn">{missing ? 'Not set yet' : 'Not confirmed yet'}</StatusText>. {missing ? 'Type it to see occupancy, busy days and prices.' : row.until}
          </p>
        )}
        <p className="mt-1 max-w-prose text-small">{row.effect}</p>
        {confirmed && saved && <p className="figures text-small text-ink-soft">Saved by {actorName(by ?? 'Unknown').replace(/^The/, 'the')}, {formatTimestamp(saved)}</p>}
      </div>
      <div className="md:self-center">
        <Button size="small" variant={confirmed ? 'secondary' : 'primary'} onClick={onEdit}>
          {confirmed ? 'Change' : missing ? 'Set it' : 'Check and confirm'}<span className="sr-only">: {row.title}</span>
        </Button>
      </div>
    </li>
  )
}

const NUMBERS: Partial<Record<SettingKey, NumberRules & { field: string; unit: string; hint?: string }>> = {
  total_rooms: { field: 'Rooms you can sell each night', label: 'the number of rooms', unit: 'rooms', min: 1, max: 5000, whole: true, hint: 'Count only rooms that guests can book.' },
  peak_demand_threshold: { field: 'Busy from', label: 'the busy limit', unit: '% of the rooms', min: 1, max: 100, whole: true },
  low_demand_threshold: { field: 'Quiet below', label: 'the quiet limit', unit: '% of the rooms', min: 0, max: 99, whole: true },
  forecast_horizon_days: { field: 'Days to forecast', label: 'the number of days', unit: 'days', min: 7, max: 365, whole: true },
}

function SettingForm({ row, settings, onClose }: { row: Row; settings: Setting[]; onClose: () => void }) {
  const save = useSaveSettings()
  const done = useToast()
  const [typed, setTyped] = useState<Partial<Record<SettingKey, string>>>(() =>
    Object.fromEntries(settings.filter((item) => row.keys.includes(item.key)).map((item) => [item.key, String(item.value ?? '')])),
  )
  const [days, setDays] = useState(() => daysOf(settings))
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  const errors: Record<string, string | undefined> = { ...fieldErrors(save.error), ...problems }

  const send = () => {
    const found: Record<string, string | undefined> = {}
    const values: Partial<Record<SettingKey, unknown>> = {}
    for (const key of row.keys) {
      const rules = NUMBERS[key]
      if (!rules) {
        values[key] = key === 'weekend_days' ? days : typed[key]
        continue
      }
      const answer = readNumber(typed[key] ?? '', rules)
      found[key] = answer.error
      values[key] = answer.value
    }
    const { low_demand_threshold: low, peak_demand_threshold: peak } = values
    if (typeof low === 'number' && typeof peak === 'number' && low >= peak) found.low_demand_threshold = 'This must be lower than the busy limit.'
    setProblems(found)
    if (Object.values(found).some(Boolean)) return
    save.mutate(values, { onSuccess: () => { done(`${row.title} saved.`); onClose() } })
  }

  return (
    <FormDialog title={row.title} onClose={onClose} saveText="Save and use" onSave={send} busy={save.isPending} error={save.error}>
      <p>{row.warning ?? row.effect}</p>
      {row.keys.map((key) => {
        const rules = NUMBERS[key]
        if (rules) {
          return (
            <Field key={key} label={rules.field} hint={rules.hint} error={errors[key]}>
              <NumberInput whole unit={rules.unit} value={typed[key] ?? ''} onChange={(value) => setTyped({ ...typed, [key]: value })} />
            </Field>
          )
        }
        if (key === 'default_currency') {
          return (
            <Field key={key} label="Currency" error={errors[key]}>
              <Select
                value={typed[key] ?? ''}
                onChange={(value) => setTyped({ ...typed, [key]: value })}
                options={[{ value: 'ETB', label: 'ETB, Ethiopian birr' }, { value: 'USD', label: 'USD, US dollar' }, { value: 'EUR', label: 'EUR, euro' }]}
              />
            </Field>
          )
        }
        return (
          <FieldGroup key={key} label="Days with the weekend price" error={errors[key]}>
            <div className="grid grid-cols-2">
              {WEEKDAYS.map((day) => (
                <Checkbox key={day} label={day} checked={days.includes(day)} onChange={(on) => setDays(on ? [...days, day] : days.filter((item) => item !== day))} />
              ))}
            </div>
          </FieldGroup>
        )
      })}
    </FormDialog>
  )
}
