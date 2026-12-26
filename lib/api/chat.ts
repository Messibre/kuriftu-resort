'use client'
import { api } from './client'
import type { ChatTicket } from './types'

/** A ticket works once and for 60 seconds. Ask for a new one before every connection. */
export const getChatTicket = (sessionId?: string) => api.post<ChatTicket>('/chat/ticket', sessionId ? { session_id: sessionId } : {})
export const chatAddress = ({ ws_url, ticket }: ChatTicket) => `${ws_url.replace(/\/+$/, '')}/ws/chat?ticket=${encodeURIComponent(ticket)}`
