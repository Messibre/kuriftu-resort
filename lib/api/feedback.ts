'use client'
import { api } from './client'
import { useChange, useRead } from './hooks'
import type { DateRange, Feedback, FeedbackInput, Sentiment } from './types'

export const useFeedback = (filter: DateRange & { sentiment?: Sentiment }) => useRead<{ feedback: Feedback[] }>('feedback', '/feedback', filter)
export const useAddFeedback = () => useChange((input: FeedbackInput) => api.post<unknown>('/feedback', input), ['feedback', 'notifications'])
