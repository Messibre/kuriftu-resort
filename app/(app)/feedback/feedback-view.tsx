'use client'
import { useState } from 'react'
import { lastDays, PeriodFilter } from '@/components/period-filter'
import { Button } from '@/components/ui/button'
import { Field, Select } from '@/components/ui/field'
import { StatusText } from '@/components/ui/labels'
import { PageHeader, Section } from '@/components/ui/page'
import { ExportMenu } from '@/components/ui/range'
import { EmptyState, QueryView } from '@/components/ui/states'
import { useFeedback } from '@/lib/api/feedback'
import type { DateRange, Feedback, Sentiment } from '@/lib/api/types'
import { cx } from '@/lib/cx'
import { formatDay, formatEthiopian, formatRange } from '@/lib/dates'
import { count, number } from '@/lib/format'
import { FeedbackForm } from './feedback-form'
import { SENTIMENTS, summarize } from './summary'

const PAGE = 30
const SOURCES = { email: 'By email', survey: 'From a survey', admin: 'Told to our team' }

export function FeedbackView({ today, first }: { today: string; first: Sentiment | 'all' }) {
  const [range, setRange] = useState(() => lastDays(today, '90'))
  const [sentiment, setSentiment] = useState<string>(first)
  const [adding, setAdding] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const query = useFeedback(range)
  return (
    <>
      <PageHeader title="Feedback" intro="What guests said, without room numbers." actions={<Button variant="primary" onClick={() => setAdding(true)}>Add comment</Button>} />
      <PeriodFilter today={today} start="90" range={range} onChange={(next) => { setRange(next); setShown(PAGE) }}>
        <Field label="Mood">
          <Select value={sentiment} onChange={(next) => { setSentiment(next); setShown(PAGE) }} options={[{ value: 'all', label: 'All' }, ...SENTIMENTS]} />
        </Field>
      </PeriodFilter>
      <QueryView query={query}>
        {({ feedback }) => {
          if (feedback.length === 0) {
            return <EmptyState title="No comments for these dates">Choose more days, or add a comment that a guest gave you.</EmptyState>
          }
          const items = sentiment === 'all' ? feedback : feedback.filter((item) => item.sentiment === sentiment)
          const name = SENTIMENTS.find((item) => item.value === sentiment)?.label.toLowerCase()
          return (
            <div>
              <Summary items={feedback} range={range} />
              <Section title={name ? count(items.length, `${name} comment`) : count(items.length, 'comment')} note="Newest first">
                {items.length === 0 ? (
                  <p>No {name} comments for these dates.</p>
                ) : (
                  <ul className="-mt-2 max-w-3xl">
                    {items.slice(0, shown).map((item) => <Comment key={item.id} item={item} />)}
                  </ul>
                )}
                {items.length > shown && (
                  <div className="mt-4">
                    <Button onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, items.length - shown)} more</Button>
                  </div>
                )}
              </Section>
              <Section title="Download" note={`All ${count(feedback.length, 'comment')} of these dates${name ? ', not only the ones you see' : ''}`}>
                <ExportMenu kind="feedback" range={range} />
              </Section>
            </div>
          )
        }}
      </QueryView>
      {adding && <FeedbackForm today={today} onClose={() => setAdding(false)} />}
    </>
  )
}

function Summary({ items, range }: { items: Feedback[]; range: DateRange }) {
  const { answers, average, ratings, sentiments } = summarize(items)
  return (
    <Section title="Summary" note={`${count(answers, 'comment')}, ${formatRange(range.start_date, range.end_date)}`}>
      <div className="flex flex-wrap items-start gap-x-16 gap-y-6">
        <div>
          <p className="figures text-big font-semibold">{number(average)}</p>
          <p className="mt-2">average rating out of 5, from {count(answers, 'answer')}</p>
          <p className="mt-3 text-small">{sentiments.map((item) => `${item.count} ${item.label.toLowerCase()}`).join(', ')}</p>
        </div>
        <table className="w-full max-w-sm">
          <caption className="sr-only">How many guests gave each rating</caption>
          <thead className="sr-only"><tr><th scope="col">Rating</th><th scope="col">Comments</th></tr></thead>
          <tbody>
            {ratings.map(({ rating, count: many }) => (
              <tr key={rating}>
                <th scope="row" className="w-16 py-0.5 text-left text-small font-normal">{rating} of 5</th>
                <td className="py-0.5">
                  <div className="flex items-center gap-3">
                    <svg aria-hidden viewBox="0 0 100 10" preserveAspectRatio="none" className="h-3 min-w-0 flex-1">
                      <rect width="100" height="10" className="fill-sand" />
                      <rect width={(many / answers) * 100} height="10" className="fill-lake" />
                    </svg>
                    <span className="w-8 text-right text-small font-semibold">{many}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

const isLong = (text: string) => text.length > 420 || text.split('\n').length > 6

function Comment({ item }: { item: Feedback }) {
  const [open, setOpen] = useState(false)
  const label = SENTIMENTS.find((entry) => entry.value === item.sentiment)?.label
  return (
    <li className="border-b border-line py-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
        <p className="figures font-semibold">{item.rating} of 5</p>
        <p className="text-small"><StatusText status={item.sentiment === 'negative' ? 'warn' : item.sentiment === 'positive' ? 'ok' : 'neutral'}>{label}</StatusText></p>
        <p className="figures text-small text-ink-soft">{formatDay(item.date)} · {formatEthiopian(item.date)}</p>
      </div>
      <p dir="auto" className={cx('mt-2 whitespace-pre-line', isLong(item.comment) && !open && 'line-clamp-6')}>{item.comment}</p>
      {isLong(item.comment) && (
        <Button size="small" variant="quiet" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show less' : 'Read all'}</Button>
      )}
      <p className="mt-1.5 text-small text-ink-soft">{item.guest_name || 'No name'}. {SOURCES[item.source]}</p>
    </li>
  )
}
