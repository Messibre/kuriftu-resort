import type { Setting, SettingKey, StaffingRule } from '@/lib/api/types'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** The value of one setting. A value of the wrong kind counts as missing. */
export const numberOf = (settings: Setting[], key: SettingKey) => {
  const value = settings.find((item) => item.key === key)?.value
  return typeof value === 'number' ? value : null
}

/** "Spa and pool" is kept as spa_and_pool. Null when no name can be made from it. */
export function departmentKey(name: string): string | null {
  const key = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  return /^[a-z][a-z0-9_]{1,39}$/.test(key) ? key : null
}

/** The same sum the server uses for the schedule. */
export function peopleFor(rooms: number, rule: Pick<StaffingRule, 'guest_ratio' | 'min_staff' | 'max_staff'>): number {
  const need = Math.max(rule.min_staff, rooms > 0 ? Math.ceil(rooms / rule.guest_ratio) : 0)
  return rule.max_staff === null ? need : Math.min(need, rule.max_staff)
}
