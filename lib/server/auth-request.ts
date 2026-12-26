import 'server-only'
import type { NextRequest } from 'next/server'
import { getEnv } from './env'
import { errorResponse, wrongOrigin } from './errors'
import { readLimited } from './read-limited'
import { isSameSite } from './security'

/** Reads a small JSON form that must come from our own pages. */
export async function readForm(request: NextRequest): Promise<Record<string, string> | Response> {
  if (!isSameSite(request.method, request.headers, getEnv().siteOrigin)) return wrongOrigin()
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return errorResponse(422, 'invalid', 'Send the data as JSON.')
  }
  const text = await readLimited(request, 10_000)
  try {
    if (text === null) throw new Error('too long')
    const data: unknown = JSON.parse(text)
    if (typeof data !== 'object' || data === null) throw new Error('not a form')
    return Object.fromEntries(Object.entries(data).filter((pair): pair is [string, string] => typeof pair[1] === 'string'))
  } catch {
    return errorResponse(422, 'invalid', 'The form could not be read.')
  }
}

export const tooManyTries = () =>
  errorResponse(429, 'too_many_requests', 'Too many tries. Wait 15 minutes, then try again.')
