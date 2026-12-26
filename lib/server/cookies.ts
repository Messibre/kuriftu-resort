import 'server-only'
import type { NextRequest } from 'next/server'
import { getEnv } from './env'
import type { Tokens } from './supabase'

const DAY = 24 * 60 * 60
/** People log in again after a week without use. */
const LOGIN_DAYS = 7

export function cookieNames(secure: boolean) {
  const prefix = secure ? '__Host-' : ''
  return { access: `${prefix}gz-access`, refresh: `${prefix}gz-refresh`, setup: `${prefix}gz-setup` }
}

function cookie(name: string, value: string, maxAge: number, secure: boolean): string {
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`
}

export function loginCookies(tokens: Tokens, secure: boolean): string[] {
  const names = cookieNames(secure)
  return [
    cookie(names.access, tokens.access, LOGIN_DAYS * DAY, secure),
    cookie(names.refresh, tokens.refresh, LOGIN_DAYS * DAY, secure),
  ]
}

export function clearedCookies(secure: boolean): string[] {
  return Object.values(cookieNames(secure)).map((name) => cookie(name, '', 0, secure))
}

export function setupCookie(value: string, secure: boolean): string {
  return cookie(cookieNames(secure).setup, value, value ? 600 : 0, secure)
}

export function addCookies(response: Response, cookies: string[]): Response {
  for (const value of cookies) response.headers.append('Set-Cookie', value)
  return response
}

export function readTokens(request: NextRequest): Partial<Tokens> {
  const names = cookieNames(getEnv().secureCookies)
  return { access: request.cookies.get(names.access)?.value, refresh: request.cookies.get(names.refresh)?.value }
}
