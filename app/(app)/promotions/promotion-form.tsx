'use client'
import Link from 'next/link'
import { useState } from 'react'
import { FieldGroup, FormDialog } from '@/components/form-dialog'
import { Checkbox, DateInput, Field, Input, NumberInput, Textarea } from '@/components/ui/field'
import { QueryView, Skeleton } from '@/components/ui/states'
import { useToast } from '@/components/ui/toast'
import { fieldErrors } from '@/lib/api/client'
import { usePriceRules } from '@/lib/api/pricing'
import { useAddPromotion, useUpdatePromotion } from '@/lib/api/promotions'
import type { Promotion } from '@/lib/api/types'
import { isDay } from '@/lib/dates'
import { readNumber } from '@/lib/format'

export function PromotionForm({ promotion, today, onClose }: { promotion?: Promotion; today: string; onClose: () => void }) {
  const add = useAddPromotion()
  const update = useUpdatePromotion()
  const change = promotion ? update : add
  const rules = usePriceRules()
  const done = useToast()
  const [title, setTitle] = useState(promotion?.title ?? '')
  const [description, setDescription] = useState(promotion?.description ?? '')
  const [start, setStart] = useState(promotion?.start_date ?? today)
  const [end, setEnd] = useState(promotion?.end_date ?? '')
  const [discount, setDiscount] = useState(promotion ? String(promotion.discount_percent) : '')
  const [roomTypes, setRoomTypes] = useState(promotion?.room_types ?? [])
  const [active, setActive] = useState(promotion?.is_active ?? true)
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  const errors: Record<string, string | undefined> = { ...fieldErrors(change.error), ...problems }

  const save = () => {
    const percent = readNumber(discount, { label: 'the discount', min: 0, max: 100 })
    const found = {
      title: title.trim() ? undefined : 'Type a name.',
      start_date: isDay(start) ? undefined : 'Choose the first day.',
      end_date: !isDay(end) ? 'Choose the last day.' : end < start ? 'The last day must not be before the first day.' : undefined,
      discount_percent: percent.value === 0 ? 'The discount must be more than 0.' : percent.error,
      room_types: roomTypes.length === 0 && rules.data?.rules.length ? 'Choose at least one room type.' : undefined,
    }
    setProblems(found)
    if (percent.value === null || Object.values(found).some(Boolean)) return
    const input = {
      title: title.trim(), description: description.trim() || null, start_date: start, end_date: end,
      discount_percent: percent.value, room_types: roomTypes, is_active: active,
    }
    const onSuccess = () => {
      done(`${input.title} is ${promotion ? 'changed' : 'added'}.`)
      onClose()
    }
    if (promotion) update.mutate({ id: promotion.id, ...input }, { onSuccess })
    else add.mutate(input, { onSuccess })
  }

  return (
    <FormDialog
      title={promotion ? 'Edit promotion' : 'Add promotion'}
      place="side"
      onClose={onClose}
      saveText={promotion ? 'Save changes' : 'Add promotion'}
      onSave={save}
      busy={change.isPending}
      error={change.error}
    >
      <Field label="Name" error={errors.title}><Input value={title} onChange={setTitle} maxLength={120} /></Field>
      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <Field label="First day" error={errors.start_date}><DateInput value={start} onChange={setStart} /></Field>
        <Field label="Last day" error={errors.end_date}><DateInput value={end} onChange={setEnd} min={isDay(start) ? start : undefined} /></Field>
      </div>
      <Field label="Discount" error={errors.discount_percent}><NumberInput value={discount} onChange={setDiscount} unit="%" /></Field>
      <FieldGroup label="Room types" hint="These come from your price rules." error={errors.room_types}>
        <QueryView query={rules} loading={<Skeleton lines={2} />}>
          {({ rules: known }) => {
            const names = known.map((rule) => rule.room_type)
            const all = [...names, ...(promotion?.room_types ?? []).filter((name) => !names.includes(name))]
            if (all.length === 0) {
              return (
                <p>
                  There are no room types yet. Add them in <Link href="/forecast?tab=rules" prefetch={false} className="link">the price rules</Link>, or save without.
                </p>
              )
            }
            return all.map((name) => (
              <Checkbox
                key={name}
                label={name}
                hint={names.includes(name) ? undefined : 'Not in the price rules any more'}
                checked={roomTypes.includes(name)}
                onChange={(on) => setRoomTypes(on ? [...roomTypes, name] : roomTypes.filter((item) => item !== name))}
              />
            ))
          }}
        </QueryView>
      </FieldGroup>
      <Field label="What guests get" optional error={errors.description}>
        <Textarea value={description} onChange={setDescription} rows={4} maxLength={2000} />
      </Field>
      <Checkbox label="Switched on" hint="Switch it off to prepare a promotion that must not run yet." checked={active} onChange={setActive} />
    </FormDialog>
  )
}
