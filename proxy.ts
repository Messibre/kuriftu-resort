import { NextResponse, type NextRequest } from 'next/server'
import { getEnv } from '@/lib/server/env'
import { contentSecurityPolicy } from '@/lib/server/security'

/*
 * This file only sets headers. It does not decide who may see a page:
 * app/(app)/layout.tsx, requireRole() on each page and the API do that.
 */
export function proxy(request: NextRequest) {
  const env = getEnv()
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64')
  const policy = contentSecurityPolicy(
    nonce,
    env.apiBaseUrl,
    env.siteOrigin.startsWith('https:'),
    process.env.NODE_ENV === 'development',
  )
  const headers = new Headers(request.headers)
  headers.set('Content-Security-Policy', policy)
  headers.set('x-page-path', request.nextUrl.pathname + request.nextUrl.search)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('Content-Security-Policy', policy)
  response.headers.set('Cache-Control', 'no-store')
  return response
}

export const config = { matcher: ['/((?!api/|_next/static|_next/image|icon.svg|apple-icon.png|robots.txt).*)'] }
