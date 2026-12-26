import 'server-only'

export type Env = {
  supabaseUrl: string
  supabaseAnonKey: string
  apiBaseUrl: string
  /** Origin of this website, for example https://desk.example.com */
  siteOrigin: string
  secureCookies: boolean
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

function readUrl(name: string, source: Record<string, string | undefined>): URL {
  const text = source[name]?.trim()
  if (!text) throw new Error(`${name} is missing. See .env.example.`)
  let url: URL
  try {
    url = new URL(text)
  } catch {
    throw new Error(`${name} is not a web address.`)
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname))) {
    throw new Error(`${name} must start with https:// (http:// is only allowed on localhost).`)
  }
  return url
}

const withoutSlash = (url: URL) => url.href.replace(/\/+$/, '')

/** Throws when something is missing or unsafe, so nothing works half set up. */
export function readEnv(source: Record<string, string | undefined>): Env {
  const site = readUrl('SITE_URL', source)
  const supabase = readUrl('SUPABASE_URL', source)
  const api = readUrl('API_BASE_URL', source)
  const supabaseAnonKey = source.SUPABASE_ANON_KEY?.trim()
  if (!supabaseAnonKey) throw new Error('SUPABASE_ANON_KEY is missing. See .env.example.')

  const insecure = source.ALLOW_INSECURE_COOKIES === 'true'
  if (insecure && !LOCAL_HOSTS.has(site.hostname)) {
    throw new Error('ALLOW_INSECURE_COOKIES is only allowed when SITE_URL is on localhost.')
  }
  return {
    supabaseUrl: withoutSlash(supabase),
    supabaseAnonKey,
    apiBaseUrl: withoutSlash(api),
    siteOrigin: site.origin,
    secureCookies: !insecure,
  }
}

let cached: Env | undefined
export function getEnv(): Env {
  cached ??= readEnv(process.env)
  return cached
}
