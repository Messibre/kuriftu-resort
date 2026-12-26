import 'server-only'
import { createHash } from 'node:crypto'
import { getEnv } from './env'

export type Tokens = { access: string; refresh: string }

/** The login service said no (wrong password, old link, ended session). */
export class AuthRefused extends Error {
  constructor(public status: number, public code: string) {
    super(`login service refused: ${status} ${code}`)
  }
}
/** The login service did not answer or is broken. This says nothing about the person. */
export class AuthDown extends Error {}

async function call(path: string, init: { method: string; body?: unknown; bearer?: string }): Promise<Record<string, unknown>> {
  const env = getEnv()
  let response: Response
  try {
    response = await fetch(`${env.supabaseUrl}/auth/v1${path}`, {
      method: init.method,
      headers: {
        apikey: env.supabaseAnonKey,
        Authorization: `Bearer ${init.bearer ?? env.supabaseAnonKey}`,
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new AuthDown('no answer')
  }
  const text = await response.text().catch(() => '')
  let data: Record<string, unknown> = {}
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    if (response.ok) throw new AuthDown('answer is not JSON')
  }
  if (response.ok) return data
  // 429 is a limit on the whole website, not a wrong password.
  if (response.status >= 500 || response.status === 429) throw new AuthDown(`status ${response.status}`)
  throw new AuthRefused(response.status, String(data.error_code ?? data.error ?? data.code ?? ''))
}

function toTokens(data: Record<string, unknown>): Tokens {
  const { access_token: access, refresh_token: refresh } = data
  // Cookie values must not contain separators. Real tokens never do.
  const clean = (value: unknown): value is string => typeof value === 'string' && /^[\w.~+/=-]+$/.test(value)
  if (!clean(access) || !clean(refresh)) throw new AuthDown('answer has no tokens')
  return { access, refresh }
}

export const signIn = async (email: string, password: string) =>
  toTokens(await call('/token?grant_type=password', { method: 'POST', body: { email, password } }))

export async function signOut(access: string, scope: 'local' | 'others') {
  await call(`/logout?scope=${scope}`, { method: 'POST', bearer: access })
}

export async function sendResetEmail(email: string) {
  const target = encodeURIComponent(`${getEnv().siteOrigin}/reset-password`)
  await call(`/recover?redirect_to=${target}`, { method: 'POST', body: { email } })
}

export const openLink = async (type: 'invite' | 'recovery', token: string) =>
  toTokens(await call('/verify', { method: 'POST', body: { type, token_hash: token } }))

export async function setPassword(access: string, password: string) {
  await call('/user', { method: 'PUT', bearer: access, body: { password } })
}

/** Seconds until the token ends. Not a security check: the API checks the signature. */
export function secondsLeft(access: string | undefined, now = Date.now()): number {
  try {
    const payload = JSON.parse(Buffer.from(access!.split('.')[1]!, 'base64url').toString('utf8')) as { exp?: unknown }
    return typeof payload.exp === 'number' ? payload.exp - now / 1000 : 0
  } catch {
    return 0
  }
}

const KEEP_MS = 10_000
const running = new Map<string, Promise<Tokens>>()
const ended = new Set<string>()
const keyOf = (refresh: string) => createHash('sha256').update(refresh).digest('hex')

/** After logging out, a renewal that is still running must not give the login back. */
export function forget(refresh: string) {
  const key = keyOf(refresh)
  running.delete(key)
  ended.add(key)
  setTimeout(() => ended.delete(key), 60_000).unref()
}

/**
 * Gets new tokens. A page often sends several requests at once, all with the same old refresh token.
 * They share one call, because a refresh token may be used only once.
 */
export function refreshTokens(refresh: string): Promise<Tokens> {
  const key = keyOf(refresh)
  if (ended.has(key)) return Promise.reject(new AuthRefused(401, 'logged_out'))
  const existing = running.get(key)
  if (existing) return existing
  const promise = call('/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: refresh } }).then((data) => {
    if (ended.has(key)) throw new AuthRefused(401, 'logged_out')
    return toTokens(data)
  })
  running.set(key, promise)
  promise.then(
    () => setTimeout(() => running.delete(key), KEEP_MS).unref(),
    () => running.delete(key),
  )
  return promise
}
