'use client'
import { useState } from 'react'
import { FieldGroup, FormDialog } from '@/components/form-dialog'
import { SegmentedControl } from '@/components/ui/choice'
import { DateInput, Field, Input, Select, Textarea } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { useToast } from '@/components/ui/toast'
import { fieldErrors } from '@/lib/api/client'
import { useAddFeedback } from '@/lib/api/feedback'
import type { FeedbackInput } from '@/lib/api/types'
import { isDay } from '@/lib/dates'
import { hasRoomNumber, isSentiment, RATINGS, sentimentFor, SENTIMENTS } from './summary'

const LONGEST = 4000

export function FeedbackForm({ today, onClose }: { today: string; onClose: () => void }) {
  const add = useAddFeedback()
  const done = useToast()
  const [date, setDate] = useState(today)
  const [rating, setRating] = useState('')
  const [sentiment, setSentiment] = useState('')
  const [comment, setComment] = useState('')
  const [guest, setGuest] = useState('')
  const [source, setSource] = useState('admin')
  const [problems, setProblems] = useState<Record<string, string | undefined>>({})
  const errors: Record<string, string | undefined> = { ...fieldErrors(add.error), ...problems }

  const save = () => {
    const found = {
      date: !isDay(date) ? 'Choose the day.' : date > today ? 'Choose today or an earlier day.' : undefined,
      rating: rating ? undefined : 'Choose a rating.',
      sentiment: isSentiment(sentiment) ? undefined : 'Choose the mood.',
      comment: !comment.trim() ? 'Type what the guest said.' : comment.trim().length > LONGEST ? `Use ${LONGEST} letters or fewer.` : undefined,
    }
    setProblems(found)
    if (!isSentiment(sentiment) || Object.values(found).some(Boolean)) return
    add.mutate(
      { date, rating: Number(rating), sentiment, comment: comment.trim(), guest_name: guest.trim() || null, source: source as FeedbackInput['source'] },
      { onSuccess: () => { done('The comment is added.'); onClose() } },
    )
  }

  return (
    <FormDialog title="Add comment" place="side" onClose={onClose} saveText="Add comment" onSave={save} busy={add.isPending} error={add.error}>
      <p>A comment cannot be changed or deleted here later, so read it once more before you add it.</p>
      <Field label="What the guest said" hint="In any language. Leave out room numbers and phone numbers." error={errors.comment}>
        <Textarea value={comment} onChange={setComment} rows={6} dir="auto" />
      </Field>
      {comment.length > LONGEST - 500 && <p className="figures text-small text-ink-soft">{comment.length} of {LONGEST} letters used</p>}
      {hasRoomNumber(`${comment} ${guest}`) && <Notice tone="warn">This looks like a room number. Please take it out before you add the comment.</Notice>}
      <FieldGroup label="Rating" hint="1 is very bad, 5 is very good." error={errors.rating}>
        <SegmentedControl
          label="Rating"
          value={rating}
          options={[...RATINGS].reverse().map((value) => ({ value: String(value), label: String(value) }))}
          onChange={(value) => {
            setRating(value)
            setSentiment(sentimentFor(Number(value)))
          }}
        />
      </FieldGroup>
      <Field label="Mood" hint="Filled in from the rating. Change it when the words say something else." error={errors.sentiment}>
        <Select value={sentiment} onChange={setSentiment} options={SENTIMENTS} placeholder="Choose" />
      </Field>
      <Field label="Day" error={errors.date}><DateInput value={date} onChange={setDate} max={today} /></Field>
      <Field label="Guest name" optional error={errors.guest_name}><Input value={guest} onChange={setGuest} maxLength={120} autoComplete="off" dir="auto" /></Field>
      <Field label="Where it came from">
        <Select value={source} onChange={setSource} options={[{ value: 'admin', label: 'Told to our team' }, { value: 'email', label: 'Email' }, { value: 'survey', label: 'Survey' }]} />
      </Field>
    </FormDialog>
  )
}
