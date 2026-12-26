import type { NextRequest } from 'next/server'
import { readForm, tooManyTries } from '@/lib/server/auth-request'
import { addCookies, loginCookies } from '@/lib/server/cookies'
import { getEnv } from '@/lib/server/env'
import { errorResponse, okResponse, serviceDown } from '@/lib/server/errors'
import { clientAddress, loginByAddress, loginByPerson } from '@/lib/server/limiter'
import { AuthRefused, signIn } from '@/lib/server/supabase'

export async function POST(request: NextRequest) {
  const form = await readForm(request)
  if (form instanceof Response) return form
  const email = form.email?.trim().toLowerCase() ?? ''
  const password = form.password ?? ''
  if (!email || !password) {
    return errorResponse(422, 'invalid', 'Type your email and your password.', {
      ...(email ? {} : { email: 'Type your email.' }),
      ...(password ? {} : { password: 'Type your password.' }),
    })
  }

  const address = clientAddress(request.headers)
  const person = `${address} ${email}`
  if (!loginByAddress.allow(address) || !loginByPerson.allow(person)) return tooManyTries()

  // A wrong password always takes about the same time, so nobody can find out which emails exist.
  const slow = new Promise((resolve) => setTimeout(resolve, 700))
  try {
    const tokens = await signIn(email, password)
    loginByPerson.clear(person)
    return addCookies(okResponse({ ok: true }), loginCookies(tokens, getEnv().secureCookies))
  } catch (error) {
    // The same words for an unknown email, a wrong password and a blocked account.
    if (!(error instanceof AuthRefused)) return serviceDown()
    await slow
    return errorResponse(401, 'not_logged_in', 'The email or password is not right.')
  }
}
