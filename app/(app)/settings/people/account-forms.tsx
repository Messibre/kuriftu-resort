'use client'
import { useState } from 'react'
import { FormDialog } from '@/components/form-dialog'
import { Field, Input, Select } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { useToast } from '@/components/ui/toast'
import { errorMessage, fieldErrors } from '@/lib/api/client'
import { useStaff } from '@/lib/api/staff'
import type { Role, UserAccount } from '@/lib/api/types'
import { useInviteUser, useUpdateUser } from '@/lib/api/users'
import { ROLE_NAMES } from '@/lib/format'
import { freeStaff, isLastOwner } from './accounts'
import type { OneTimeLink } from './link-dialog'

const ROLES = (['staff', 'manager', 'owner'] as const).map((value) => ({ value, label: ROLE_NAMES[value] }))
const isRole = (value: string): value is Role => value in ROLE_NAMES
type Problems = Record<string, string | undefined>

type StaffFieldProps = { users: UserAccount[]; user?: UserAccount; role: string; value: string; onChange: (value: string) => void; error?: string }
function StaffField({ users, user, role, value, onChange, error }: StaffFieldProps) {
  const staff = useStaff(true)
  return (
    <div className="space-y-2">
      <Field
        label="Name on the staff list"
        optional
        hint={role === 'staff' ? 'Needed to see their own shifts.' : 'Only when this person also works shifts.'}
        error={error}
      >
        <Select value={value} onChange={onChange} placeholder={staff.isPending ? 'Loading the staff list…' : 'Not linked'} options={freeStaff(staff.data?.staff ?? [], users, user)} />
      </Field>
      {staff.isError && <Notice tone="error">The staff list could not be loaded. {errorMessage(staff.error)}</Notice>}
      {role === 'staff' && !value && <p className="text-small font-semibold text-warn">Without a link this person sees no shifts.</p>}
    </div>
  )
}

export function InviteForm({ users, onClose, onLink }: { users: UserAccount[]; onClose: () => void; onLink: (link: OneTimeLink) => void }) {
  const invite = useInviteUser()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('')
  const [staffId, setStaffId] = useState('')
  const [problems, setProblems] = useState<Problems>({})
  const errors: Problems = { ...fieldErrors(invite.error), ...problems }
  const save = () => {
    const found = {
      full_name: name.trim() ? undefined : 'Type the name.',
      email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) ? undefined : 'Type a full email address.',
      role: isRole(role) ? undefined : 'Choose a role.',
    }
    setProblems(found)
    if (!isRole(role) || Object.values(found).some(Boolean)) return
    const full_name = name.trim()
    invite.mutate(
      { full_name, email: email.trim(), role, staff_id: staffId ? Number(staffId) : null },
      { onSuccess: ({ invite_link }) => onLink({ kind: 'invite', name: full_name, url: invite_link }) },
    )
  }
  return (
    <FormDialog title="Invite a person" onClose={onClose} saveText="Make the invitation" onSave={save} busy={invite.isPending} error={invite.error}>
      <Field label="Name" error={errors.full_name}><Input value={name} onChange={setName} maxLength={120} autoComplete="off" /></Field>
      <Field label="Email" hint="They log in with it. Nothing is sent to it." error={errors.email}>
        <Input type="email" value={email} onChange={setEmail} maxLength={200} autoComplete="off" autoCapitalize="none" spellCheck={false} />
      </Field>
      <Field label="Role" error={errors.role}><Select value={role} onChange={setRole} options={ROLES} placeholder="Choose" /></Field>
      <StaffField users={users} role={role} value={staffId} onChange={setStaffId} error={errors.staff_id} />
      {role === 'owner' && <Notice tone="warn">An owner can do everything, also switch off your account.</Notice>}
    </FormDialog>
  )
}

export function EditAccount({ user, users, isMe, onClose }: { user: UserAccount; users: UserAccount[]; isMe: boolean; onClose: () => void }) {
  const update = useUpdateUser()
  const done = useToast()
  const [name, setName] = useState(user.full_name ?? '')
  const [role, setRole] = useState<string>(user.role)
  const [staffId, setStaffId] = useState(user.staff_id === null ? '' : String(user.staff_id))
  const [problems, setProblems] = useState<Problems>({})
  const errors: Problems = { ...fieldErrors(update.error), ...problems }
  const locked = isLastOwner(user, users)
  const save = () => {
    const full_name = name.trim()
    setProblems({ full_name: full_name ? undefined : 'Type the name.' })
    if (!full_name || !isRole(role)) return
    update.mutate(
      { user_id: user.user_id, full_name, role, staff_id: staffId ? Number(staffId) : null },
      { onSuccess: () => { done(`${full_name} is changed.`); onClose() } },
    )
  }
  return (
    <FormDialog title={`Edit ${user.full_name || user.email}`} onClose={onClose} saveText="Save changes" onSave={save} busy={update.isPending} error={update.error}>
      <p className="wrap-anywhere">{user.email}<span className="block text-small text-ink-soft">The email cannot be changed. For a new email, invite the person again and switch this account off.</span></p>
      <Field label="Name" error={errors.full_name}><Input value={name} onChange={setName} maxLength={120} autoComplete="off" /></Field>
      <Field label="Role" hint={locked ? 'This is the only owner, so the role must stay. Make another person owner first.' : undefined} error={errors.role}>
        <Select value={role} onChange={setRole} options={ROLES} disabled={locked} />
      </Field>
      {isMe && role !== 'owner' && <Notice tone="warn">This is your own account. After saving you cannot open this page any more.</Notice>}
      <StaffField users={users} user={user} role={role} value={staffId} onChange={setStaffId} error={errors.staff_id} />
    </FormDialog>
  )
}
