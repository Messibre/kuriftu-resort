import 'server-only'
import { cookies } from 'next/headers'
import { withQuery } from '@/lib/api/client'
import { cookieNames } from './cookies'
import { getEnv } from './env'

const TIMEOUT_MS = 3_000

/**
 * Reads one answer of the API while the page is made, so a slow phone does not have to ask for it later.
 * null means it did not work. The browser then asks by itself and shows what is wrong.
 * Call requireRole first: it renews an old login.
 */
export async function readApi<T>(path: string, query: Record<string, string>): Promise<T | null> {
  const env = getEnv()
  const access = (await cookies()).get(cookieNames(env.secureCookies).access)?.value
  try {
    const response = await fetch(`${env.apiBaseUrl}${withQuery(path, query)}`, {
      headers: { Authorization: `Bearer ${access}`, Accept: 'application/json' },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    return response.ok ? ((await response.json()) as T) : null
  } catch {
    return null
  }
}
