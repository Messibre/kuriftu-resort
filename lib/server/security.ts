import 'server-only'

/**
 * Only pages of this website may be used as "go here next".
 * Anything else becomes "/", so a link cannot send people to another site.
 */
export function safeNext(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/'
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return '/'
  let url: URL
  try {
    url = new URL(value, 'http://site.invalid')
  } catch {
    return '/'
  }
  if (url.origin !== 'http://site.invalid' || url.pathname.startsWith('//')) return '/'
  if (/^\/(api|login|starting|no-access)(\/|$)/i.test(url.pathname)) return '/'
  url.searchParams.delete('_rsc')
  return url.pathname + url.search
}

/** True when a request that changes something really comes from our own pages. */
export function isSameSite(method: string, headers: Headers, siteOrigin: string): boolean {
  const fetchSite = headers.get('sec-fetch-site')
  if (method === 'GET' || method === 'HEAD') return fetchSite !== 'cross-site'
  if (fetchSite && fetchSite !== 'same-origin') return false
  const origin = headers.get('origin')
  if (origin) return origin === siteOrigin
  return fetchSite === 'same-origin'
}

export function contentSecurityPolicy(nonce: string, apiBaseUrl: string, https: boolean, development: boolean): string {
  const socket = new URL(apiBaseUrl).origin.replace(/^http/, 'ws')
  return [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    development ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${socket}`,
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ')
}
