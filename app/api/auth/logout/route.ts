import type { NextRequest } from 'next/server'
import { addCookies, clearedCookies, readTokens } from '@/lib/server/cookies'
import { getEnv } from '@/lib/server/env'
import { okResponse, wrongOrigin } from '@/lib/server/errors'
import { isSameSite } from '@/lib/server/security'
import { forget, refreshTokens, secondsLeft, signOut } from '@/lib/server/supabase'

export async function POST(request: NextRequest) {
  const env = getEnv()
  if (!isSameSite(request.method, request.headers, env.siteOrigin)) return wrongOrigin()
  let { access } = readTokens(request)
  const { refresh } = readTokens(request)
  let ended = true
  try {
    if (refresh && secondsLeft(access) < 10) access = (await refreshTokens(refresh)).access
    if (access) await signOut(access, 'local')
  } catch {
    // This browser is logged out anyway. The login service may keep the session until it ends by itself.
    ended = false
  }
  if (refresh) forget(refresh)
  return addCookies(okResponse({ ok: true, session_ended: ended }), clearedCookies(env.secureCookies))
}
