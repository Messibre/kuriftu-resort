import type { Staff, UserAccount } from '@/lib/api/types'
import { departmentName } from '@/lib/format'

/** The server refuses it too. This is only to say it before somebody tries. */
export const isLastOwner = (user: UserAccount, users: UserAccount[]) =>
  user.role === 'owner' && user.is_active && !users.some((other) => other.user_id !== user.user_id && other.role === 'owner' && other.is_active)

/** People on the staff list that no other working account uses. */
export function freeStaff(staff: Staff[], users: UserAccount[], user?: UserAccount) {
  const taken = new Set(users.filter((other) => other.is_active && other.user_id !== user?.user_id).map((other) => other.staff_id))
  return staff
    .filter((person) => person.staff_id === user?.staff_id || (person.is_active && !taken.has(person.staff_id)))
    .map((person) => ({ value: String(person.staff_id), label: `${person.name}, ${departmentName(person.department)}` }))
}
