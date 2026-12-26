import 'server-only'
import type { NextRequest } from 'next/server'
import { allowedPath } from './allowlist'
import { addCookies, clearedCookies, loginCookies, readTokens } from './cookies'
import { getEnv } from './env'
import { errorResponse, lostAnswer, notLoggedIn, serviceDown, wrongOrigin } from './errors'
import { readLimited } from './read-limited'
import { isSameSite } from './security'
import { AuthRefused, refreshTokens, secondsLeft } from './supabase'

const TIMEOUT_MS = 60_000
const MAX_BODY = 256 * 1024
const RENEW_BEFORE_SECONDS = 60
const PASS_BACK = ['content-type', 'content-disposition', 'retry-after']

function pathSegments(pathname: string): string[] | null {
  try {
    return pathname.replace(/^\/api\//, '').split('/').map(decodeURIComponent)
  } catch {
    return null
  }
}

/** Passes one allowed request from the browser to the API and adds the login token. */
export async function forward(request: NextRequest): Promise<Response> {
  const env = getEnv()
  if (!isSameSite(request.method, request.headers, env.siteOrigin)) return wrongOrigin()

  const segments = pathSegments(request.nextUrl.pathname)
  const path = segments && allowedPath(request.method, segments)
  if (!path) return errorResponse(404, 'not_found', 'This address does not exist.')

  let body: string | undefined
  if (request.method === 'POST' || request.method === 'PUT') {
    const text = await readLimited(request, MAX_BODY)
    if (text === null) return errorResponse(422, 'invalid', 'This is too much data to send at once.')
    body = text
    if (body && !request.headers.get('content-type')?.startsWith('application/json')) {
      return errorResponse(422, 'invalid', 'Send the data as JSON.')
    }
  }

  let { access, refresh } = readTokens(request)
  let newCookies: string[] = []

  const renew = async (): Promise<Response | null> => {
    if (!refresh) return addCookies(notLoggedIn(), clearedCookies(env.secureCookies))
    try {
      const tokens = await refreshTokens(refresh)
      access = tokens.access
      refresh = undefined
      newCookies = loginCookies(tokens, env.secureCookies)
      return null
    } catch (error) {
      if (error instanceof AuthRefused) return addCookies(notLoggedIn(), clearedCookies(env.secureCookies))
      return serviceDown()
    }
  }

  if (secondsLeft(access) < RENEW_BEFORE_SECONDS) {
    if (!access && !refresh) return notLoggedIn()
    const problem = await renew()
    if (problem) return problem
  }

  const query = new URLSearchParams(request.nextUrl.search)
  query.delete('_rsc')
  const target = `${env.apiBaseUrl}${path}${query.size ? `?${query}` : ''}`
  const send = () =>
    fetch(target, {
      method: request.method,
      headers: {
        Accept: request.headers.get('accept') ?? 'application/json',
        Authorization: `Bearer ${access}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body || undefined,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(TIMEOUT_MS)]),
    })

  const noAnswer = () => (request.method === 'GET' ? serviceDown() : lostAnswer())
  let answer: Response
  try {
    answer = await send()
    // The API refused before doing anything, so it is safe to send the same request once more.
    if (answer.status === 401 && refresh) {
      await answer.body?.cancel()
      const problem = await renew()
      if (problem) return problem
      answer = await send()
    }
  } catch {
    return addCookies(noAnswer(), newCookies)
  }

  const type = answer.headers.get('content-type') ?? ''
  // Error pages from the hosting service are HTML. Never show those to people.
  if (!answer.ok && !type.includes('application/json')) {
    await answer.body?.cancel()
    return addCookies(
      answer.status === 500 && request.method === 'GET' ? errorResponse(500, 'server_error', 'Something went wrong on the server.') : noAnswer(),
      newCookies,
    )
  }

  const headers = new Headers({ 'Cache-Control': 'no-store' })
  for (const name of PASS_BACK) {
    const value = answer.headers.get(name)
    if (value) headers.set(name, value)
  }
  return addCookies(new Response(answer.body, { status: answer.status, headers }), newCookies)
}
