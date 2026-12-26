'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { DateInput, Field } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { PageHeader, Section } from '@/components/ui/page'
import { ExportMenu } from '@/components/ui/range'
import { EmptyState, QueryView } from '@/components/ui/states'
import { Table } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { errorMessage } from '@/lib/api/client'
import { usePriceRules } from '@/lib/api/pricing'
import { useDeletePromotion, usePromotions, useUpdatePromotion } from '@/lib/api/promotions'
import type { Promotion } from '@/lib/api/types'
import { daysBetween, formatEthiopian, formatRange, isDay } from '@/lib/dates'
import { number } from '@/lib/format'
import { exportRange, promotionState, timeLeft, type PromotionState } from './groups'
import { PromotionForm } from './promotion-form'

type Asked = { kind: 'add' } | { kind: 'edit' | 'delete'; promotion: Promotion }

const GROUPS: { state: PromotionState; title: string; empty?: string }[] = [
  { state: 'running', title: 'Running now', empty: 'No promotion is running today.' },
  { state: 'coming', title: 'Coming', empty: 'No promotion is planned.' },
  { state: 'off', title: 'Switched off' },
  { state: 'finished', title: 'Finished' },
]

export function PromotionsView({ today }: { today: string }) {
  const query = usePromotions()
  usePriceRules() // so the form opens with its room types
  const [asked, setAsked] = useState<Asked | null>(null)
  const close = () => setAsked(null)
  return (
    <>
      <PageHeader
        title="Promotions"
        intro="A list of offers for your team. It does not change prices here or in your booking system."
        actions={<Button variant="primary" onClick={() => setAsked({ kind: 'add' })}>Add promotion</Button>}
      />
      <QueryView query={query}>
        {({ promotions }) =>
          promotions.length === 0 ? (
            <EmptyState title="No promotions yet">Add the first one with its dates, discount and room types.</EmptyState>
          ) : (
            <div>
              {GROUPS.map(({ state, title, empty }) => {
                const rows = promotions.filter((item) => promotionState(item, today) === state)
                if (rows.length === 0 && !empty) return null
                return (
                  <Section key={state} title={title}>
                    {rows.length === 0 ? <p>{empty}</p> : <List title={title} rows={rows} today={today} onAsk={setAsked} />}
                  </Section>
                )
              })}
              <Download promotions={promotions} today={today} />
            </div>
          )
        }
      </QueryView>
      {asked?.kind === 'add' && <PromotionForm today={today} onClose={close} />}
      {asked?.kind === 'edit' && <PromotionForm today={today} promotion={asked.promotion} onClose={close} />}
      {asked?.kind === 'delete' && <DeletePromotion promotion={asked.promotion} onClose={close} />}
    </>
  )
}

function List({ title, rows, today, onAsk }: { title: string; rows: Promotion[]; today: string; onAsk: (asked: Asked) => void }) {
  return (
    <Table
      caption={title}
      rows={rows}
      rowKey={(row) => row.id}
      columns={[
        {
          key: 'title',
          header: 'Promotion',
          render: (row) => (
            <div className="md:w-44 lg:w-72">
              <p>{row.title}</p>
              {row.description && <p className="whitespace-pre-line text-small font-normal text-ink-soft">{row.description}</p>}
            </div>
          ),
        },
        {
          key: 'dates',
          header: 'Dates',
          render: (row) => {
            const left = timeLeft(row, today)
            return (
              <div className="md:min-w-44">
                <p className="figures">{formatRange(row.start_date, row.end_date)}</p>
                <p className="figures text-small text-ink-soft">{formatEthiopian(row.start_date)} to {formatEthiopian(row.end_date)}</p>
                {left && <p className="text-small font-semibold">{left}</p>}
              </div>
            )
          },
        },
        { key: 'discount', header: 'Discount', render: (row) => <span className="figures">{number(row.discount_percent)}%</span> },
        { key: 'rooms', header: 'Room types', render: (row) => row.room_types.join(', ') || 'Not set' },
        { key: 'actions', header: 'Actions', bare: true, render: (row) => <Actions promotion={row} today={today} onAsk={onAsk} /> },
      ]}
    />
  )
}

function Actions({ promotion, today, onAsk }: { promotion: Promotion; today: string; onAsk: (asked: Asked) => void }) {
  const update = useUpdatePromotion()
  const done = useToast()
  const about = <span className="sr-only"> {promotion.title}</span>
  const turn = () => {
    const is_active = !promotion.is_active
    update.mutate({ ...promotion, is_active }, { onSuccess: () => done(`${promotion.title} is switched ${is_active ? 'on' : 'off'}.`) })
  }
  return (
    <div className="space-y-2 max-md:pt-2">
      <div className="flex flex-wrap gap-2 md:justify-end">
        {promotionState(promotion, today) !== 'finished' && (
          <Button size="small" busy={update.isPending} onClick={turn}>Switch {promotion.is_active ? 'off' : 'on'}{about}</Button>
        )}
        <Button size="small" onClick={() => onAsk({ kind: 'edit', promotion })}>Edit{about}</Button>
        <Button size="small" variant="quiet" onClick={() => onAsk({ kind: 'delete', promotion })}>Delete{about}</Button>
      </div>
      {update.isError && <Notice tone="error">{errorMessage(update.error)}</Notice>}
    </div>
  )
}

function DeletePromotion({ promotion, onClose }: { promotion: Promotion; onClose: () => void }) {
  const remove = useDeletePromotion()
  const done = useToast()
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={`Delete ${promotion.title}?`}
      confirmText="Delete promotion"
      busyText="Deleting…"
      danger
      busy={remove.isPending}
      error={remove.error}
      onConfirm={() => remove.mutate(promotion.id, { onSuccess: () => { done(`${promotion.title} is deleted.`); onClose() } })}
    >
      <p>It will be gone from this list for everyone. To stop it but keep it, switch it off.</p>
    </ConfirmDialog>
  )
}

function Download({ promotions, today }: { promotions: Promotion[]; today: string }) {
  const [range, setRange] = useState(() => exportRange(promotions, today))
  const problem = !isDay(range.start_date) || !isDay(range.end_date)
    ? 'Choose both dates.'
    : range.end_date < range.start_date
      ? 'The last day must be after the first day.'
      : daysBetween(range.start_date, range.end_date) >= 400
        ? 'Choose 400 days or fewer.'
        : null
  return (
    <Section title="Download" note="The file has every promotion with at least one day between these dates.">
      <div className="mb-4 flex flex-wrap items-start gap-x-4 gap-y-3">
        <Field label="From"><DateInput value={range.start_date} onChange={(start_date) => setRange({ ...range, start_date })} /></Field>
        <Field label="To" error={problem}><DateInput value={range.end_date} onChange={(end_date) => setRange({ ...range, end_date })} /></Field>
      </div>
      {!problem && <ExportMenu kind="promotions" range={range} />}
    </Section>
  )
}
