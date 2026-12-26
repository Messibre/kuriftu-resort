import type { Feedback, Sentiment } from '@/lib/api/types'

export const SENTIMENTS: { value: Sentiment; label: string }[] = [
  { value: 'positive', label: 'Positive' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'negative', label: 'Negative' },
]
export const isSentiment = (value: unknown): value is Sentiment => SENTIMENTS.some((item) => item.value === value)
export const RATINGS = [5, 4, 3, 2, 1] as const

/** Only counts and one average. There is no average without answers. */
export function summarize(items: Pick<Feedback, 'rating' | 'sentiment'>[]) {
  return {
    answers: items.length,
    average: items.length === 0 ? null : items.reduce((sum, item) => sum + item.rating, 0) / items.length,
    ratings: RATINGS.map((rating) => ({ rating, count: items.filter((item) => item.rating === rating).length })),
    sentiments: SENTIMENTS.map(({ value, label }) => ({ value, label, count: items.filter((item) => item.sentiment === value).length })),
  }
}

export const sentimentFor = (rating: number): Sentiment => (rating >= 4 ? 'positive' : rating === 3 ? 'neutral' : 'negative')

/** "room 12", "Room no. 204", "ክፍል 12". Guests must stay private, so the form asks to take it out. */
export const hasRoomNumber = (text: string) => /(?:\brooms?|\brm\.?|ክፍል)\s*(?:no\.?|number|nr\.?|#|ቁጥር)?\s*[:#]?\s*\d+(?!\s*(?:%|nights?|days?|times?|hours?|minutes?|birr))\b/iu.test(text)
