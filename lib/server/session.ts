import 'server-only'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import type { Me, Role } from '@/lib/api/types'
import { cookieNames } from './cookies'
import { getEnv } from './env'
import { safeNext } from './security'
import { secondsLeft } from './supabase'

/** Longer than this and people see "The server is waking up", which tries again by itself. */
const ME_TIMEOUT_MS = 6_000

/** app/(app)/error.tsx looks for this and shows the waking-up page. */
export const SERVICE_DOWN = 'SERVICE_DOWN'

export async function pagePath(): Promise<string> {
  return safeNext((await headers()).get('x-page-path'))
}

/** The person who is logged in, or null when the API does not answer. Sends everyone else away. */
export const getMe = cache(async (): Promise<Me | null> => {
  const env = getEnv()
  const jar = await cookies()
  const names = cookieNames(env.secureCookies)
  const access = jar.get(names.access)?.value
  const refresh = jar.get(names.refresh)?.value
  const next = encodeURIComponent(await pagePath())
  if (!access && !refresh) redirect(`/login?next=${next}`)
  if (secondsLeft(access) < 30) redirect(refresh ? `/api/auth/refresh?next=${next}` : `/login?next=${next}`)

  let response: Response
  try {
    response = await fetch(`${env.apiBaseUrl}/me`, {
      headers: { Authorization: `Bearer ${access}`, Accept: 'application/json' },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(ME_TIMEOUT_MS),
    })
  } catch {
    return null
  }
  if (response.status === 401) redirect(`/login?next=${next}`)
  if (response.status === 403) redirect('/no-access?why=account')
  if (!response.ok) return null
  try {
    const me = (await response.json()) as Me
    return me.user_id && ['owner', 'manager', 'staff'].includes(me.role) ? me : null
  } catch {
    return null
  }
})

/** Is somebody logged in in this browser? For a warning only, never for access. */
export async function hasLogin(): Promise<boolean> {
  return (await cookies()).has(cookieNames(getEnv().secureCookies).refresh)
}

/**
 * Put this first in every page. The API checks the role again on every request;
 * this only makes sure nobody is shown a page they cannot use.
 */
export async function requireRole(...roles: Role[]): Promise<Me> {
  const me = await getMe()
  if (!me) throw Object.assign(new Error('The API does not answer.'), { digest: SERVICE_DOWN })
  if (!roles.includes(me.role)) redirect(me.role === 'staff' && (await pagePath()) === '/' ? '/my-shifts' : '/no-access?why=page')
  return me
}
