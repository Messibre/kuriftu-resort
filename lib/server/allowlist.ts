import 'server-only'

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

const DATE = '\\d{4}-\\d{2}-\\d{2}'
const ID = '\\d{1,18}'
const UUID = '[0-9a-fA-F-]{36}'
// A name may hold a slash. It is checked and sent in its encoded form, so it can never become a part of the address.
const NAME = '[^/]{1,900}'

// The only requests that are passed on. Taken from docs/CONTRACT.md in the API repo.
// /health, /docs, /openapi.json and /model/reload are left out on purpose.
const RULES: [string, Method[]][] = [
  ['me', ['GET']],
  ['today', ['GET']],
  ['forecast', ['GET']],
  ['override', ['POST']],
  [`override/${DATE}`, ['DELETE']],
  ['pricing', ['GET']],
  ['pricing/approve', ['POST']],
  [`pricing/approve/${DATE}/${NAME}`, ['DELETE']],
  ['pricing/rules', ['GET', 'PUT']],
  [`pricing/rules/${NAME}`, ['DELETE']],
  ['occupancy', ['GET', 'PUT']],
  ['revenue', ['GET']],
  ['events', ['GET', 'POST']],
  [`events/${ID}`, ['PUT', 'DELETE']],
  ['holidays', ['GET']],
  ['staff', ['GET', 'POST']],
  [`staff/${ID}`, ['PUT', 'DELETE']],
  ['staffing', ['GET']],
  ['staffing/override', ['POST']],
  [`staffing/override/${DATE}/${NAME}`, ['DELETE']],
  ['schedule', ['GET']],
  ['schedule/generate', ['POST']],
  ['schedule/publish', ['POST']],
  ['schedule/shifts', ['POST']],
  [`schedule/shifts/${ID}`, ['PUT', 'DELETE']],
  ['my/shifts', ['GET']],
  ['promotions', ['GET', 'POST']],
  [`promotions/${ID}`, ['PUT', 'DELETE']],
  ['feedback', ['GET', 'POST']],
  ['notifications', ['GET']],
  ['notifications/read-all', ['PUT']],
  ['notifications/clear-all', ['DELETE']],
  [`notifications/${ID}/read`, ['PUT']],
  [`notifications/${ID}`, ['DELETE']],
  ['notification-preferences', ['GET', 'PUT']],
  ['audit-log', ['GET']],
  ['exports/(?:forecast|occupancy|schedule|feedback|promotions)', ['GET']],
  ['settings', ['GET', 'PUT']],
  ['settings/staffing-rules', ['GET', 'PUT']],
  ['users', ['GET']],
  ['users/invite', ['POST']],
  [`users/${UUID}`, ['PUT']],
  [`users/${UUID}/reset-link`, ['POST']],
  ['backup', ['GET']],
  ['system', ['GET']],
  ['model', ['GET']],
  ['model/activate', ['POST']],
  ['model/rollback', ['POST']],
  ['chat/ticket', ['POST']],
]
const COMPILED = RULES.map(([path, methods]) => ({ pattern: new RegExp(`^${path}$`), methods }))

/** Returns the path to call on the API, or null when the request is not on the list. */
export function allowedPath(method: string, segments: string[]): string | null {
  if (segments.some((part) => part === '' || part === '.' || /[\\\u0000-\u001f]/.test(part) || part.split('/').some((piece) => ['', '.', '..'].includes(piece.trim())))) return null
  const path = segments.map(encodeURIComponent).join('/')
  const rule = COMPILED.find(({ pattern }) => pattern.test(path))
  if (!rule || !(rule.methods as string[]).includes(method)) return null
  return `/${path}`
}
