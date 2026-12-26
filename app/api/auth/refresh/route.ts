import type { NextRequest } from 'next/server'
import { addCookies, clearedCookies, loginCookies, readTokens } from '@/lib/server/cookies'
import { getEnv } from '@/lib/server/env'
import { safeNext } from '@/lib/server/security'
import { AuthRefused, refreshTokens } from '@/lib/server/supabase'

const go = (location: string) =>
  new Response(null, { status: 303, headers: { Location: location, 'Cache-Control': 'no-store' } })

/** Pages cannot write cookies while they are drawn, so they send the browser here to renew the login. */
export async function GET(request: NextRequest) {
  const { secureCookies } = getEnv()
  const next = safeNext(request.nextUrl.searchParams.get('next'))
  const { refresh } = readTokens(request)
  const login = () => addCookies(go(`/login?next=${encodeURIComponent(next)}`), clearedCookies(secureCookies))
  if (!refresh) return login()
  try {
    return addCookies(go(next), loginCookies(await refreshTokens(refresh), secureCookies))
  } catch (error) {
    if (error instanceof AuthRefused) return login()
    return go(`/starting?next=${encodeURIComponent(next)}`)
  }
}
