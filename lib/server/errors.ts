import 'server-only'
import type { ErrorCode } from '@/lib/api/types'

const NO_STORE = { 'Cache-Control': 'no-store' }

export function errorResponse(status: number, code: ErrorCode, message: string, fields?: Record<string, string>): Response {
  return Response.json({ error: { code, message, ...(fields ? { fields } : {}) } }, { status, headers: NO_STORE })
}

export const notLoggedIn = () => errorResponse(401, 'not_logged_in', 'Please log in again.')
export const serviceDown = () =>
  errorResponse(503, 'service_down', 'The server did not answer. It may be waking up. Try again in a minute.')
/** The change was sent, but no answer came back. It may be saved, so nobody may read "not saved". */
export const lostAnswer = () =>
  Response.json(
    { error: { code: 'service_down', message: 'The server did not answer. We do not know if this was saved. Check before you try again.', unsure: true } },
    { status: 503, headers: NO_STORE },
  )
export const wrongOrigin = () => errorResponse(403, 'no_access', 'This request did not come from the website.')

export function okResponse(body: unknown): Response {
  return Response.json(body, { headers: NO_STORE })
}
