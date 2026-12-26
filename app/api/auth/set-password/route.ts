import { createHash } from 'node:crypto'
import type { NextRequest } from 'next/server'
import { passwordProblem } from '@/lib/password'
import { readForm, tooManyTries } from '@/lib/server/auth-request'
import { addCookies, cookieNames, loginCookies, setupCookie } from '@/lib/server/cookies'
import { getEnv } from '@/lib/server/env'
import { errorResponse, okResponse, serviceDown } from '@/lib/server/errors'
import { clientAddress, linkByAddress } from '@/lib/server/limiter'
import { AuthRefused, setPassword, signOut, openLink, type Tokens } from '@/lib/server/supabase'

/*
 * A link token works once. If the login service then refuses the password, the person must be able to
 * choose another one, so the opened session waits for 10 minutes in a cookie tied to that same link.
 */
export async function POST(request: NextRequest) {
  const form = await readForm(request)
  if (form instanceof Response) return form
  const { type, token = '', password = '' } = form
  if (type !== 'invite' && type !== 'recovery') return errorResponse(422, 'invalid', 'This link is not complete.')
  if (!/^[\w.-]{10,500}$/.test(token)) return errorResponse(422, 'invalid', 'This link is not complete.', { token: 'Missing' })
  const problem = passwordProblem(password)
  if (problem) return errorResponse(422, 'invalid', problem, { password: problem })
  if (!linkByAddress.allow(clientAddress(request.headers))) return tooManyTries()

  const secure = getEnv().secureCookies
  const linkId = createHash('sha256').update(`${type}:${token}`).digest('hex')
  const [waitingFor, access, refresh] = (request.cookies.get(cookieNames(secure).setup)?.value ?? '').split('|')

  let tokens: Tokens
  try {
    tokens = waitingFor === linkId && access && refresh ? { access, refresh } : await openLink(type, token)
  } catch (error) {
    if (!(error instanceof AuthRefused)) return serviceDown()
    return errorResponse(422, 'invalid', 'This link is too old or was already used. Ask the owner for a new one.', { token: 'Not valid' })
  }

  const waiting = setupCookie(`${linkId}|${tokens.access}|${tokens.refresh}`, secure)
  try {
    await setPassword(tokens.access, password)
  } catch (error) {
    if (!(error instanceof AuthRefused)) return addCookies(serviceDown(), [waiting])
    const message =
      error.code === 'same_password'
        ? 'This is your old password. Choose a new one.'
        : 'The login service did not accept this password. Choose a longer one.'
    return addCookies(errorResponse(422, 'invalid', message, { password: message }), [waiting])
  }
  // Whoever knew the old password must be logged out everywhere.
  if (type === 'recovery') await signOut(tokens.access, 'others').catch(() => undefined)
  return addCookies(okResponse({ ok: true }), [...loginCookies(tokens, secure), setupCookie('', secure)])
}
