import type { ErrorCode } from './types'

const TIMEOUT_MS = 70_000

export class ApiError extends Error {
  readonly code: ErrorCode
  readonly status: number
  readonly fields: Record<string, string>
  /** The change was sent but no answer came back: it may be saved. */
  readonly unsure: boolean
  constructor(code: ErrorCode, message: string, status: number, fields: Record<string, string> = {}, unsure = false) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.fields = fields
    this.unsure = unsure
  }
}

type Query = Record<string, string | number | boolean | null | undefined>
type Options = { query?: Query; body?: unknown; signal?: AbortSignal }

export function withQuery(path: string, query: Query = {}): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  return params.size ? `${path}?${params}` : path
}

async function toError(response: Response): Promise<ApiError> {
  try {
    const { error } = (await response.json()) as { error: { code: ErrorCode; message: string; fields?: Record<string, string>; unsure?: boolean } }
    if (error.code && error.message) return new ApiError(error.code, error.message, response.status, error.fields, error.unsure === true)
  } catch {
    // Not our error shape. Use plain words below.
  }
  return new ApiError('server_error', 'Something went wrong on the server. Nothing was confirmed as saved.', response.status)
}

function goToLogin() {
  // What somebody is typing in a dialog must not be lost. The next request after closing it goes to the login.
  if (document.querySelector('dialog[open]')) return
  const next = window.location.pathname + window.location.search
  window.location.assign(`/login?next=${encodeURIComponent(next)}`)
}

async function send(method: string, path: string, { query, body, signal }: Options = {}): Promise<Response> {
  const offlineBefore = typeof navigator !== 'undefined' && !navigator.onLine
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(withQuery(`/api${path}`, query), {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    const offline = typeof navigator !== 'undefined' && !navigator.onLine
    const start = offline ? 'You are offline.' : 'The server did not answer.'
    const end = method === 'GET' ? 'Try again in a minute.' : 'We do not know if this was saved. Check before you try again.'
    if (offlineBefore && method !== 'GET') throw new ApiError('service_down', 'You are offline. This was not saved.', 0)
    throw new ApiError('service_down', `${start} ${end}`, 0, {}, method !== 'GET')
  }
  if (response.ok) return response
  const error = await toError(response)
  if (error.status === 401 && !path.startsWith('/auth/')) {
    if (method === 'GET') goToLogin()
    else throw new ApiError('not_logged_in', 'Your login has ended. Log in again in a new tab, then come back here and save.', 401)
  }
  throw error
}

async function json<T>(method: string, path: string, options?: Options): Promise<T> {
  const response = await send(method, path, options)
  try {
    return (await response.json()) as T
  } catch {
    // An answer we cannot read is not a success.
    throw new ApiError('server_error', 'The server sent an answer we could not read. Check if the change was saved.', response.status, {}, method !== 'GET')
  }
}

/** Paths are the ones in CONTRACT.md, without /api. */
export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) => json<T>('GET', path, { query, signal }),
  post: <T>(path: string, body: unknown = {}) => json<T>('POST', path, { body }),
  put: <T>(path: string, body: unknown = {}) => json<T>('PUT', path, { body }),
  delete: <T>(path: string) => json<T>('DELETE', path),
}

/** Downloads a file and hands it to the browser. Fails loudly when the server does not send a file. */
export async function download(path: string, query: Query, fallbackName: string): Promise<string> {
  const response = await send('GET', path, { query })
  const blob = await response.blob()
  if (blob.size === 0) throw new ApiError('server_error', 'The file was empty. Try again.', response.status)
  const disposition = response.headers.get('content-disposition') ?? ''
  const name = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? fallbackName
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return name
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Try again.'
}

/** The messages for single fields of a form: what the page found itself first, then what the server said. */
export function fieldErrors(error: unknown, found: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  const own = Object.fromEntries(Object.entries(found).filter(([, text]) => text))
  return { ...(error instanceof ApiError ? error.fields : {}), ...own }
}
