import type { AuditEntry } from './api/types'
import { formatDay, formatRange, formatTimestamp, isDay } from './dates'
import { count, departmentName } from './format'

type Data = Record<string, unknown>
const object = (value: unknown): Data => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Data) : {})
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : typeof value === 'number' ? String(value) : null
const day = (value: unknown) => (isDay(value) ? formatDay(value, 'short') : null)
const join = (...parts: (string | null | false)[]) => parts.filter(Boolean).join(' ')

const FIELD_NAMES: Record<string, string> = {
  rooms_sold: 'rooms sold', average_rate: 'average rate', new_prediction: 'rooms', approved_price: 'price',
  hourly_rate: 'hourly pay', is_active: 'active', shift_start: 'start time',
  shift_end: 'end time', staff_id: 'staff member', full_name: 'name', discount_percent: 'discount', guest_ratio: 'rooms per person',
  min_staff: 'smallest team', max_staff: 'largest team', setting_value: 'value', event_name: 'name', room_types: 'room types',
  suggested_price: 'suggested price', approved_count: 'number of people', recommended_count: 'suggested number of people',
}
export const fieldName = (key: string) => FIELD_NAMES[key] ?? key.replaceAll('_', ' ')

const SETTING_NAMES: Record<string, string> = {
  total_rooms: 'number of rooms', default_currency: 'currency', peak_demand_threshold: 'busy day limit',
  low_demand_threshold: 'quiet day limit', weekend_days: 'weekend days', forecast_horizon_days: 'forecast length',
}

/** One value from the log in plain words. */
export function auditValue(value: unknown, field?: string): string {
  if (value === null || value === undefined || value === '') return 'nothing'
  if (typeof value === 'boolean') return value ? 'yes' : 'no'
  if (isDay(value)) return formatDay(value)
  if (Array.isArray(value)) return value.map((item) => auditValue(item)).join(', ') || 'nothing'
  if (typeof value === 'object') return Object.entries(value).map(([key, item]) => `${fieldName(key)}: ${auditValue(item)}`).join(', ') || 'nothing'
  if (typeof value === 'string' && field === 'department') return departmentName(value)
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d/.test(value)) return formatTimestamp(value)
  return String(value)
}

/** Fields that only the software needs. The confirm times are told as a sentence. */
const TECHNICAL = new Set([
  'id', 'user_id', 'setting_key', 'is_current', 'created_by', 'updated_by', 'approved_by', 'activated_by', 'confirmed_at', 'rate_confirmed_at',
  'hf_repo', 'hf_revision', 'file_path', 'sha256', 'environment',
])
/** The schedule marks a shift as made by hand or not. People do not need that word. */
const isTechnical = (field: string, value: unknown) => TECHNICAL.has(field) || (field === 'source' && ['generated', 'manual', 'legacy'].includes(String(value)))
export type AuditDetail = { field: string; from?: unknown; to: unknown }

/** What was there before and after. New and deleted things have only one side. */
export function auditDetails({ details: raw }: Pick<AuditEntry, 'details'>): AuditDetail[] {
  const { changed, values } = object(raw)
  const rows = Object.keys(object(changed)).length > 0
    ? Object.entries(object(changed)).map(([field, both]) => ({ field, from: object(both).from ?? null, to: object(both).to ?? null }))
    : Object.entries(object(values)).filter(([, value]) => value !== null && value !== '').map(([field, to]) => ({ field, to }))
  return rows.filter(({ field, to }) => !isTechnical(field, to))
}

/** Who did it. Automatic jobs have no person. */
export const actorName = (actor: string) => (['system', 'service_role', 'seed'].includes(actor) ? 'The system' : actor)

type Words = { thing: string; add: string; change: string; remove: string }
const THINGS: Record<string, Words> = {
  daily_occupancy: { thing: 'the real room count', add: 'entered', change: 'changed', remove: 'deleted' },
  forecast_overrides: { thing: 'the expected rooms', add: 'set', change: 'changed', remove: 'removed the manual number for' },
  pricing_approvals: { thing: 'the price', add: 'approved', change: 'changed', remove: 'removed' },
  pricing_rules: { thing: 'the price rule', add: 'added', change: 'changed', remove: 'deleted' },
  events: { thing: 'the event', add: 'added', change: 'changed', remove: 'deleted' },
  staff: { thing: 'the staff member', add: 'added', change: 'changed', remove: 'removed' },
  staff_overrides: { thing: 'the team size', add: 'set', change: 'changed', remove: 'removed' },
  staff_schedule: { thing: 'a shift', add: 'added', change: 'changed', remove: 'deleted' },
  staffing_rules: { thing: 'the team rule', add: 'added', change: 'changed', remove: 'deleted' },
  promotions: { thing: 'the promotion', add: 'added', change: 'changed', remove: 'deleted' },
  feedback: { thing: 'guest feedback', add: 'added', change: 'changed', remove: 'deleted' },
  resort_settings: { thing: 'the setting', add: 'added', change: 'changed', remove: 'deleted' },
  app_users: { thing: 'the account', add: 'added', change: 'changed', remove: 'deleted' },
  model_versions: { thing: 'the forecast model', add: 'added', change: 'updated', remove: 'deleted' },
}

/**
 * What happened, without the name: "approved the price 5,200 for Suite, 24 Dec".
 * It only uses what the log really says. Unknown actions keep their own name.
 */
export function auditSentence({ action, details: raw }: Pick<AuditEntry, 'action' | 'details'>): string {
  const details = object(raw)
  const values = object(details.values)
  const changed = object(details.changed)
  const [table = '', verb = ''] = action.split('.')
  const when = day(details.date ?? values.date)
  const range = isDay(details.start_date) && isDay(details.end_date) ? formatRange(details.start_date, details.end_date) : null
  const shifts = typeof details.shifts === 'number' ? count(details.shifts, 'shift') : 'shifts'

  switch (action) {
    case 'schedule.generated': {
      const unfilled = typeof details.unfilled === 'number' && details.unfilled > 0 && `, ${count(details.unfilled, 'place')} still empty`
      return `made a draft schedule with ${shifts}${range ? ` for ${range}` : ''}${unfilled || ''}`
    }
    case 'schedule.published': return join('published', shifts, range && `for ${range}`)
    case 'model.activated': return join('switched to forecast model', text(details.version))
    case 'model.rejected': return join('refused forecast model', text(details.version))
    case 'model.rollback': return 'went back to the forecast model before'
    case 'backup.downloaded': return 'downloaded a full backup'
    case 'export.downloaded': {
      const kind = text(details.kind) ?? text(details.name)
      return join('downloaded', kind ? `the ${kind} file` : 'a file', range && `for ${range}`)
    }
    case 'user.reset_link': return join('made a new password link for', text(details.email) ?? text(details.name) ?? 'an account')
    case 'user.invited': return join('invited', text(details.email) ?? text(details.name) ?? 'a new person')
  }

  const words = THINGS[table]
  if (!words) return action.replaceAll('_', ' ').replaceAll('.', ': ')
  const does = verb === 'insert' ? words.add : verb === 'delete' ? words.remove : verb === 'update' ? words.change : verb
  const name = text(details.name) ?? text(values.name) ?? text(values.event_name) ?? text(values.title) ?? (table === 'model_versions' ? (text(details.id) ?? text(values.version)) : null)

  if (verb === 'insert') {
    if (table === 'daily_occupancy' && typeof values.rooms_sold === 'number') {
      return join('entered', count(values.rooms_sold, 'real room'), when && `for ${when}`)
    }
    if (table === 'forecast_overrides' && typeof values.new_prediction === 'number') {
      return join('set the expected rooms', when && `for ${when}`, `to ${count(Math.round(values.new_prediction), 'room')}`)
    }
    if (table === 'pricing_approvals') {
      const price = Number(values.approved_price)
      return join('approved the price', Number.isFinite(price) && values.approved_price != null && price.toLocaleString('en-US'), text(values.room_type) && `for ${text(values.room_type)}`, when && `on ${when}`)
    }
    if (table === 'staff_overrides') {
      const people = Number(values.approved_count)
      return join('set the', text(values.department) && departmentName(String(values.department)).toLowerCase(), 'team', values.approved_count != null && `to ${count(people, 'person', 'people')}`, when && `on ${when}`)
    }
  }

  const label = table === 'resort_settings' ? SETTING_NAMES[text(details.id) ?? text(values.setting_key) ?? ''] : null
  const shown = label ?? (name && (['staffing_rules', 'staff_schedule', 'staff_overrides'].includes(table) ? departmentName(name) : name))
  if (label && verb === 'insert' && 'setting_value' in values) return `set the ${label} to ${auditValue(values.setting_value)}`
  const subject = table === 'staff_schedule' && shown ? `a ${shown.toLowerCase()} shift` : join(words.thing, shown && `“${shown}”`)
  const fields = Object.keys(changed).filter((field) => !isTechnical(field, object(changed[field]).to))
  if (verb === 'update' && fields.length === 0) {
    if ('confirmed_at' in changed) return join('confirmed', subject)
    // A new number for the same day keeps the old one in the database, marked as not current.
    if (object(changed.is_current).to === false) return join('stopped using an earlier entry of', words.thing, when && `for ${when}`)
    if ('rate_confirmed_at' in changed) return join('confirmed the hourly pay for', shown)
  }
  const onlyField = fields.length === 1 ? fields[0]! : null
  const single = onlyField ? object(changed[onlyField]) : {}
  if (onlyField === 'is_active') return join(single.to ? 'switched on' : 'switched off', subject)
  // Long or nested values stay in the audit log. A sentence names only the field.
  const short = (value: unknown) => typeof value !== 'object' && String(value ?? '').length <= 40
  const change = onlyField && short(single.from ?? '') && short(single.to ?? '')
    ? table === 'resort_settings'
      ? `from ${auditValue(single.from)} to ${auditValue(single.to)}`
      : `(${fieldName(onlyField)} from ${auditValue(single.from)} to ${auditValue(single.to)})`
    : fields.length > 0 && `(${fields.map(fieldName).join(', ')})`
  return join(does, subject, when && `for ${when}`, change)
}
