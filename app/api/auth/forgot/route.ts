import type { NextRequest } from 'next/server'
import { readForm, tooManyTries } from '@/lib/server/auth-request'
import { errorResponse, okResponse, serviceDown } from '@/lib/server/errors'
import { clientAddress, linkByAddress, resetByPerson } from '@/lib/server/limiter'
import { sendResetEmail } from '@/lib/server/supabase'

const SAME_TIME_MS = 1500

export async function POST(request: NextRequest) {
  const form = await readForm(request)
  if (form instanceof Response) return form
  const email = form.email?.trim().toLowerCase() ?? ''
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
    return errorResponse(422, 'invalid', 'Check the email address.', { email: 'Type a full email address.' })
  }
  const address = clientAddress(request.headers)
  if (!linkByAddress.allow(address) || !resetByPerson.allow(`${address} ${email}`)) return tooManyTries()

  // The answer is the same, and takes about the same time, whether or not the account exists.
  const [result] = await Promise.allSettled([
    sendResetEmail(email),
    new Promise((resolve) => setTimeout(resolve, SAME_TIME_MS)),
  ])
  // "no answer" happens before the login service looks at the email, so it gives nothing away.
  if (result.status === 'rejected' && (result.reason as Error).message === 'no answer') return serviceDown()
  return okResponse({ ok: true })
}
