'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { Checkbox, Field, Input, NumberInput } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { Section } from '@/components/ui/page'
import { EmptyState, QueryView } from '@/components/ui/states'
import { Table } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { errorMessage, fieldErrors } from '@/lib/api/client'
import { useDeletePriceRule, usePriceRules, useSavePriceRule } from '@/lib/api/pricing'
import type { PriceRule } from '@/lib/api/types'
import { money, readNumber } from '@/lib/format'

/** The API keeps 1.2. People see and type 120%. */
const PARTS = [
  { key: 'low_demand_multiplier', label: 'Quiet day', start: '90' },
  { key: 'medium_demand_multiplier', label: 'Normal day', start: '100' },
  { key: 'high_demand_multiplier', label: 'Busy day', start: '120' },
  { key: 'weekend_multiplier', label: 'Weekend', start: '110' },
  { key: 'holiday_multiplier', label: 'Holiday or event', start: '115' },
] as const
const asPercent = (multiplier: number) => String(Number((multiplier * 100).toFixed(2)))

export function RoomTypesTab({ currency }: { currency: string }) {
  const query = usePriceRules()
  const [form, setForm] = useState<PriceRule | 'new' | null>(null)
  const [deleting, setDeleting] = useState<PriceRule | null>(null)
  const names = query.data?.rules.map((rule) => rule.room_type) ?? []
  return (
    <Section title="Room types and base prices" note="The suggested price is the base price, changed for the kind of day." actions={<Button variant="primary" disabled={!query.data} onClick={() => setForm('new')}>Add room type</Button>}>
      <QueryView query={query}>
        {({ rules }) =>
          rules.length === 0 ? (
            <EmptyState title="No room types yet">Add a room type with its base price. Then the page can suggest prices.</EmptyState>
          ) : (
            <Table
              caption="Room types and base prices"
              rows={rules}
              rowKey={(rule) => rule.room_type}
              columns={[
                { key: 'name', header: 'Room type', render: (rule) => <>{rule.room_type}{!rule.is_active && <span className="block text-small font-normal text-ink-soft">Not in use</span>}</> },
                { key: 'base', header: 'Base price', align: 'right', render: (rule) => <span className="font-semibold">{money(rule.base_rate, currency)}</span> },
                ...PARTS.map(({ key, label }) => ({ key, header: label, align: 'right' as const, render: (rule: PriceRule) => `${asPercent(rule[key])}%` })),
                {
                  key: 'actions', header: 'Change or delete', bare: true, align: 'right',
                  render: (rule) => (
                    <span className="flex gap-2 md:justify-end">
                      <Button size="small" aria-label={`Change ${rule.room_type}`} onClick={() => setForm(rule)}>Change</Button>
                      <Button size="small" variant="quiet" aria-label={`Delete ${rule.room_type}`} onClick={() => setDeleting(rule)}>Delete</Button>
                    </span>
                  ),
                },
              ]}
            />
          )
        }
      </QueryView>
      {form && <RuleForm rule={form === 'new' ? null : form} names={names} currency={currency} onClose={() => setForm(null)} />}
      {deleting && <DeleteRule rule={deleting} onClose={() => setDeleting(null)} />}
    </Section>
  )
}

type Percents = Record<(typeof PARTS)[number]['key'], string>

function RuleForm({ rule, names, currency, onClose }: { rule: PriceRule | null; names: string[]; currency: string; onClose: () => void }) {
  const save = useSavePriceRule()
  const done = useToast()
  const [name, setName] = useState(rule?.room_type ?? '')
  const [base, setBase] = useState(rule ? String(rule.base_rate) : '')
  const [percents, setPercents] = useState(() => Object.fromEntries(PARTS.map(({ key, start }) => [key, rule ? asPercent(rule[key]) : start])) as Percents)
  const [active, setActive] = useState(rule?.is_active ?? true)
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  const errors: Record<string, string | undefined> = { ...fieldErrors(save.error), ...problems }
  const basePrice = readNumber(base, { label: 'the base price', min: 1, max: 10_000_000 })
  const read = (key: keyof Percents) => readNumber(percents[key], { label: 'a percentage', min: 10, max: 1000 })

  const submit = () => {
    const clean = name.trim()
    // Saving a name that exists would silently replace that room type.
    const taken = !rule && names.some((other) => other.toLowerCase() === clean.toLowerCase())
    const wrong: Record<string, string | undefined> = {
      // A name with a slash can be saved but never deleted: it does not fit in an address.
      room_type: !clean ? 'Type a name.' : !rule && /[/\\]/.test(clean) ? 'Do not use a slash in the name.' : taken ? 'This room type is already in the list. Change it there.' : undefined,
      base_rate: basePrice.error,
      ...Object.fromEntries(PARTS.map(({ key }) => [key, read(key).error])),
    }
    setProblems(wrong)
    if (basePrice.value === null || Object.values(wrong).some(Boolean) || save.isPending) return
    const multipliers = Object.fromEntries(PARTS.map(({ key }) => [key, Number((read(key).value! / 100).toFixed(4))])) as Record<keyof Percents, number>
    save.mutate({ room_type: clean, base_rate: basePrice.value, ...multipliers, is_active: active }, { onSuccess: () => { done(`${clean} is saved.`); onClose() } })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      place="side"
      title={rule ? `Change ${rule.room_type}` : 'Add room type'}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="rule-form" variant="primary" busy={save.isPending}>Save room type</Button>
        </>
      }
    >
      <form id="rule-form" noValidate className="space-y-4" onSubmit={(event) => { event.preventDefault(); submit() }}>
        {!rule && <Field label="Name" error={errors.room_type}><Input maxLength={60} value={name} onChange={setName} placeholder="For example: Garden room" /></Field>}
        <Field label="Base price" error={errors.base_rate}><NumberInput value={base} onChange={setBase} unit={`${currency} a night`} /></Field>
        <fieldset className="space-y-4 border-t border-line pt-4">
          <legend className="sr-only">Price for each kind of day</legend>
          <p className="text-small text-ink-soft">
            How much of the base price to charge. 100% means no change. On a weekend or holiday that percentage is used on top of the one for the day.
          </p>
          {PARTS.map(({ key, label }) => {
            const part = read(key).value
            return (
              <Field key={key} label={label} error={errors[key]}>
                <NumberInput
                  value={percents[key]}
                  onChange={(value) => setPercents({ ...percents, [key]: value })}
                  unit={`%${basePrice.value !== null && part !== null ? ` = ${money((basePrice.value * part) / 100, currency)}` : ''}`}
                />
              </Field>
            )
          })}
        </fieldset>
        <Checkbox label="Suggest prices for this room type" hint="Turn this off for rooms you do not sell now. Nothing is deleted." checked={active} onChange={setActive} />
        {save.isError && <Notice tone="error" title="Not saved">{errorMessage(save.error)}</Notice>}
      </form>
    </Dialog>
  )
}

function DeleteRule({ rule, onClose }: { rule: PriceRule; onClose: () => void }) {
  const remove = useDeletePriceRule()
  const done = useToast()
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={`Delete ${rule.room_type}?`}
      confirmText="Delete room type"
      busyText="Deleting…"
      danger
      busy={remove.isPending}
      error={remove.error}
      onConfirm={() => remove.mutate(rule.room_type, { onSuccess: () => { done(`${rule.room_type} is deleted.`); onClose() } })}
    >
      Its prices do not show on this page any more. Prices that were approved before stay saved. To stop for a while only, choose Change and turn it off.
    </ConfirmDialog>
  )
}
