import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentHref, mayOpen, navFor } from '@/lib/nav'
import { passwordProblem } from '@/lib/password'
import { allowedPath } from '@/lib/server/allowlist'
import { cookieNames, loginCookies } from '@/lib/server/cookies'
import { readEnv } from '@/lib/server/env'
import { Limiter } from '@/lib/server/limiter'
import { contentSecurityPolicy, isSameSite, safeNext } from '@/lib/server/security'
import { secondsLeft } from '@/lib/server/supabase'

const SITE = 'https://desk.example.test'
const GOOD = { SUPABASE_URL: 'https://auth.example.test', SUPABASE_ANON_KEY: 'anon', API_BASE_URL: 'https://api.example.test/', SITE_URL: SITE }
const token = (secondsFromNow: number, id = 'a') =>
  ['h', Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + secondsFromNow, id })).toString('base64url'), 's'].join('.')

describe('settings', () => {
  it('needs all four values', () => {
    expect(readEnv(GOOD)).toMatchObject({ apiBaseUrl: 'https://api.example.test', siteOrigin: SITE, secureCookies: true })
    for (const name of Object.keys(GOOD)) expect(() => readEnv({ ...GOOD, [name]: '' }), name).toThrow(name)
  })
  it('refuses http and insecure cookies outside localhost', () => {
    expect(() => readEnv({ ...GOOD, API_BASE_URL: 'http://api.example.test' })).toThrow('https')
    expect(() => readEnv({ ...GOOD, ALLOW_INSECURE_COOKIES: 'true' })).toThrow('localhost')
    expect(() => readEnv({ ...GOOD, SITE_URL: 'http://localhost.evil.test', ALLOW_INSECURE_COOKIES: 'true' })).toThrow()
    expect(readEnv({ ...GOOD, SITE_URL: 'http://localhost:3000', ALLOW_INSECURE_COOKIES: 'true' }).secureCookies).toBe(false)
  })
})

describe('safeNext', () => {
  it.each(['/', '/forecast', '/schedule?start=2026-12-21&view=week'])('keeps %s', (value) => expect(safeNext(value)).toBe(value))
  it.each([
    null, '', 'https://evil.test', '//evil.test', '/\\evil.test', '/\t/evil.test', '/\n//evil.test', 'javascript:alert(1)', 'forecast',
    '/..//evil.test', '/./\\evil.test', '/api/auth/refresh?next=/', '/login?next=/', '/starting', '/x/..//evil.test',
  ])('refuses %j', (value) => expect(safeNext(value)).toBe('/'))
})

describe('requests from other websites', () => {
  const check = (method: string, headers: Record<string, string>) => isSameSite(method, new Headers(headers), SITE)
  it('allows our own pages', () => {
    expect(check('POST', { origin: SITE, 'sec-fetch-site': 'same-origin' })).toBe(true)
    expect(check('POST', { origin: SITE })).toBe(true)
    expect(check('GET', { 'sec-fetch-site': 'none' })).toBe(true)
  })
  it('refuses the rest', () => {
    expect(check('POST', {})).toBe(false)
    expect(check('POST', { origin: 'https://evil.test' })).toBe(false)
    expect(check('POST', { origin: 'null' })).toBe(false)
    expect(check('POST', { origin: SITE, 'sec-fetch-site': 'cross-site' })).toBe(false)
    expect(check('DELETE', { origin: SITE, 'sec-fetch-site': 'same-site' })).toBe(false)
    expect(check('GET', { 'sec-fetch-site': 'cross-site' })).toBe(false)
  })
})

describe('allowed API addresses', () => {
  const path = (method: string, value: string) => allowedPath(method, value.split('/'))
  it('passes the ones in the contract', () => {
    expect(path('GET', 'me')).toBe('/me')
    expect(path('DELETE', 'override/2026-12-26')).toBe('/override/2026-12-26')
    expect(path('DELETE', 'notifications/clear-all')).toBe('/notifications/clear-all')
    expect(path('PUT', 'users/6f1c1f0e-1111-4222-8333-444455556666')).not.toBeNull()
    expect(allowedPath('DELETE', ['pricing', 'rules', 'Lake view & Suite'])).toBe('/pricing/rules/Lake%20view%20%26%20Suite')
  })
  it.each([
    ['GET', 'health'], ['GET', 'docs'], ['GET', 'openapi.json'], ['POST', 'model/reload'], ['GET', 'admin/backup'], ['POST', 'me'],
    ['DELETE', 'users/6f1c1f0e-1111-4222-8333-444455556666'], ['GET', 'staff/../model/reload'], ['GET', 'staff//'], ['GET', './me'],
    ['DELETE', 'override/tomorrow'], ['GET', 'exports/users'], ['PATCH', 'settings'],
  ])('refuses %s %s', (method, value) => expect(path(method, value)).toBeNull())
  it('refuses a hidden slash in a name', () => {
    expect(allowedPath('DELETE', ['pricing', 'rules', '../../model'])).toBeNull()
    expect(allowedPath('DELETE', ['pricing', 'rules', '..'])).toBeNull()
    expect(allowedPath('DELETE', ['pricing', 'rules', 'a/../b'])).toBeNull()
    expect(allowedPath('DELETE', ['pricing', 'rules', '/b'])).toBeNull()
    expect(allowedPath('GET', ['staff/1'])).toBeNull()
  })
  it('lets an old name with a slash be deleted, in its encoded form', () => {
    expect(allowedPath('DELETE', ['pricing', 'rules', 'Suite / Garden'])).toBe('/pricing/rules/Suite%20%2F%20Garden')
  })
})

describe('login helpers', () => {
  it('makes strict cookies', () => {
    for (const value of loginCookies({ access: 'a', refresh: 'r' }, true)) {
      expect(value).toMatch(/^__Host-gz-/)
      for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) expect(value).toContain(part)
      expect(value).not.toContain('Domain')
    }
    expect(loginCookies({ access: 'a', refresh: 'r' }, false)[0]).not.toContain('Secure')
  })
  it('reads when a token ends, and treats nonsense as ended', () => {
    expect(secondsLeft(token(600))).toBeGreaterThan(590)
    expect(secondsLeft('nonsense')).toBe(0)
    expect(secondsLeft(undefined)).toBe(0)
  })
  it('stops after too many tries and starts again later', () => {
    const limiter = new Limiter(2, 1000)
    expect([limiter.allow('a', 0), limiter.allow('a', 1), limiter.allow('a', 2), limiter.allow('b', 2), limiter.allow('a', 1002)]).toEqual([true, true, false, true, true])
  })
  it('checks passwords', () => {
    expect(passwordProblem('short')).toContain('10')
    expect(passwordProblem('aaaaaaaaaaaa')).not.toBeNull()
    expect(passwordProblem('ሰላም'.repeat(10))).toContain('long')
    expect(passwordProblem('blue lake morning')).toBeNull()
  })
  it('limits scripts to our own', () => {
    const policy = contentSecurityPolicy('abc', 'https://api.example.test/v1', true, false)
    expect(policy).toContain("connect-src 'self' wss://api.example.test;")
    expect(policy).toContain("frame-ancestors 'none'")
    expect(policy).not.toContain('unsafe')
  })
})

describe('menu', () => {
  const pages = (role: 'owner' | 'manager' | 'staff', staffId: number | null = null) => navFor(role, staffId).flatMap((group) => group.items.map((item) => item.href))
  it('shows only what the role can use', () => {
    expect(pages('staff')).toEqual(['/my-shifts', '/notifications', '/help'])
    expect(pages('manager')).not.toContain('/settings')
    expect(pages('manager', 4)).toContain('/my-shifts')
    expect(pages('owner')).toContain('/settings/people')
  })
  it('guards addresses', () => {
    expect(mayOpen('staff', '/')).toBe(false)
    expect(mayOpen('manager', '/settings/people')).toBe(false)
    expect(mayOpen('staff', '/old-data')).toBe(false)
    expect(mayOpen('manager', '/schedule')).toBe(true)
    expect(currentHref('/settings/people')).toBe('/settings/people')
  })
})

describe('gateway', () => {
  const names = cookieNames(true)
  type Call = { url: string; init: RequestInit }
  let calls: Call[]
  let answer: (url: string) => Response

  beforeEach(() => {
    vi.resetModules()
    for (const [key, value] of Object.entries(GOOD)) vi.stubEnv(key, value)
    vi.stubEnv('ALLOW_INSECURE_COOKIES', '')
    calls = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return answer(url)
    })
  })
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

  const forward = async (path: string, init: { method?: string; access?: string; refresh?: string; headers?: Record<string, string>; body?: string } = {}) => {
    const { forward: run } = await import('@/lib/server/gateway')
    const cookie = [init.access && `${names.access}=${init.access}`, init.refresh && `${names.refresh}=${init.refresh}`].filter(Boolean).join('; ')
    return run(new NextRequest(`${SITE}/api/${path}`, { method: init.method ?? 'GET', body: init.body, headers: { cookie, ...init.headers } }))
  }
  const json = (body: unknown, status = 200) => Response.json(body, { status })
  const renewed = () => json({ access_token: token(3600, 'new'), refresh_token: 'refresh-2' })
  const code = async (response: Response) => ((await response.json()) as { error: { code: string } }).error.code
  it('says "we do not know" when the answer to a change got lost', async () => {
    const headers = { origin: SITE, 'content-type': 'application/json' }
    const post = () => forward('feedback', { method: 'POST', access: token(3600), headers, body: '{}' })
    const error = async (response: Response) => ((await response.json()) as { error: { message: string; unsure?: boolean } }).error
    answer = () => { throw new TypeError('connection lost') }
    expect(await error(await post())).toMatchObject({ unsure: true, message: expect.stringContaining('We do not know if this was saved') })
    expect((await error(await forward('today', { access: token(3600) }))).unsure).toBeUndefined()
    answer = () => new Response('<h1>Bad gateway</h1>', { status: 502, headers: { 'content-type': 'text/html' } })
    expect((await error(await post())).unsure).toBe(true)
  })
  it('stops reading a body that is too large', async () => {
    const response = await forward('feedback', { method: 'POST', access: token(3600), headers: { origin: SITE, 'content-type': 'application/json' }, body: 'x'.repeat(300_000) })
    expect([response.status, calls.length]).toEqual([422, 0])
  })
  it('gives no login back after logging out', async () => {
    const { forget, refreshTokens } = await import('@/lib/server/supabase')
    answer = renewed
    const running = refreshTokens('refresh-9')
    forget('refresh-9')
    await expect(running).rejects.toThrow('refused')
    await expect(refreshTokens('refresh-9')).rejects.toThrow('refused')
  })
  const sentHeaders = (call: Call | undefined) => new Headers(call?.init.headers)

  it('adds the token and hides everything else', async () => {
    answer = () => new Response('{"ok":true}', { headers: { 'content-type': 'application/json', 'set-cookie': 'x=1', server: 'uvicorn' } })
    const access = token(3600)
    const response = await forward('today?_rsc=1', { access, refresh: 'r', headers: { 'x-api-token': 'secret', 'x-forwarded-for': '1.2.3.4' } })
    expect(calls[0]!.url).toBe('https://api.example.test/today')
    const sent = sentHeaders(calls[0])
    expect(sent.get('authorization')).toBe(`Bearer ${access}`)
    expect([sent.get('cookie'), sent.get('x-api-token'), sent.get('x-forwarded-for')]).toEqual([null, null, null])
    expect([response.headers.get('set-cookie'), response.headers.get('server'), response.headers.get('cache-control')]).toEqual([null, null, 'no-store'])
  })
  it('sends nothing on without a login, for a blocked address or for another website', async () => {
    answer = () => json({})
    expect((await forward('me')).status).toBe(401)
    expect((await forward('model/reload', { method: 'POST', access: token(3600), headers: { origin: SITE } })).status).toBe(404)
    expect((await forward('override', { method: 'POST', access: token(3600), headers: { origin: 'https://evil.test' } })).status).toBe(403)
    expect((await forward('staff/%2e%2e%2fmodel', { access: token(3600) })).status).toBe(404)
    expect(calls).toEqual([])
  })
  it('renews once when many requests come together', async () => {
    answer = (url) => (url.includes('/auth/v1/token') ? renewed() : json({ ok: true }))
    const responses = await Promise.all(Array.from({ length: 6 }, () => forward('me', { access: token(5), refresh: 'refresh-1' })))
    expect(calls.filter((call) => call.url.includes('/auth/v1/token'))).toHaveLength(1)
    for (const response of responses) {
      expect(response.status).toBe(200)
      expect(response.headers.getSetCookie()).toHaveLength(2)
    }
    expect(sentHeaders(calls.at(-1)).get('authorization')).toContain(token(3600, 'new').split('.')[1])
  })
  it('renews and tries once more when the API says 401, but only once', async () => {
    answer = (url) => (url.includes('/auth/v1/token') ? renewed() : json({ error: { code: 'not_logged_in', message: 'x' } }, 401))
    expect((await forward('me', { access: token(3600), refresh: 'refresh-3' })).status).toBe(401)
    expect(calls).toHaveLength(3)
  })
  it('logs out when the login service refuses, but not when it is down', async () => {
    answer = () => json({ error_code: 'refresh_token_not_found' }, 400)
    const refused = await forward('me', { access: token(-10), refresh: 'refresh-4' })
    expect(refused.status).toBe(401)
    expect(refused.headers.getSetCookie().join()).toContain('Max-Age=0')
    answer = () => { throw new TypeError('no network') }
    const down = await forward('me', { access: token(-10), refresh: 'refresh-5' })
    expect(await code(down)).toBe('service_down')
    expect(down.headers.getSetCookie()).toEqual([])
  })
  it('turns a dead API or an HTML error page into service_down', async () => {
    answer = () => { throw new TypeError('no network') }
    expect(await code(await forward('me', { access: token(3600) }))).toBe('service_down')
    answer = () => new Response('<html>502</html>', { status: 502, headers: { 'content-type': 'text/html' } })
    expect(await code(await forward('me', { access: token(3600) }))).toBe('service_down')
  })
  it('passes files and API errors on', async () => {
    answer = () => new Response('a,b', { headers: { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="forecast.csv"' } })
    const file = await forward('exports/forecast?format=csv', { access: token(3600) })
    expect(file.headers.get('content-disposition')).toContain('forecast.csv')
    expect(await file.text()).toBe('a,b')
    answer = () => json({ error: { code: 'invalid', message: 'x', fields: { rooms: 'Too many' } } }, 422)
    const refused = await forward('override', { method: 'POST', access: token(3600), body: '{}', headers: { origin: SITE, 'content-type': 'application/json' } })
    expect(refused.status).toBe(422)
    expect(await code(refused)).toBe('invalid')
  })
})
