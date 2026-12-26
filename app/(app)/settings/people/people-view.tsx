'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { StatusText } from '@/components/ui/labels'
import { PageHeader, Section } from '@/components/ui/page'
import { QueryView } from '@/components/ui/states'
import { Table } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { useStaff } from '@/lib/api/staff'
import type { UserAccount } from '@/lib/api/types'
import { useResetLink, useUpdateUser, useUsers } from '@/lib/api/users'
import { formatDay, resortToday } from '@/lib/dates'
import { ROLE_NAMES } from '@/lib/format'
import { isLastOwner } from './accounts'
import { EditAccount, InviteForm } from './account-forms'
import { LinkDialog, type OneTimeLink } from './link-dialog'

type Asked = { kind: 'invite' } | { kind: 'edit' | 'link' | 'off'; user: UserAccount }
const nameOf = (user: UserAccount) => user.full_name || user.email

export function PeopleView({ myId }: { myId: string }) {
  const query = useUsers()
  const staff = useStaff(true)
  const [asked, setAsked] = useState<Asked | null>(null)
  const [link, setLink] = useState<OneTimeLink | null>(null)
  const close = () => setAsked(null)
  const showLink = (next: OneTimeLink) => {
    close()
    setLink(next)
  }
  return (
    <>
      <PageHeader
        title="People and access"
        intro="Who can log in and what they can do. No email is sent from here: you get a link and send it yourself."
        actions={<Button variant="primary" onClick={() => setAsked({ kind: 'invite' })}>Invite a person</Button>}
      />
      <QueryView query={query}>
        {({ users }) => {
          const list = { users, myId, staffName: (id: number | null) => staff.data?.staff.find((person) => person.staff_id === id)?.name, onAsk: setAsked }
          const off = users.filter((user) => !user.is_active)
          return (
            <div>
              <Section title="Can log in"><Accounts {...list} title="Accounts that can log in" rows={users.filter((user) => user.is_active)} /></Section>
              {off.length > 0 && <Section title="Switched off" note="These people cannot log in. What they did stays in the audit log."><Accounts {...list} title="Accounts that are switched off" rows={off} /></Section>}
              {asked?.kind === 'invite' && <InviteForm users={users} onClose={close} onLink={showLink} />}
              {asked?.kind === 'edit' && <EditAccount user={asked.user} users={users} isMe={asked.user.user_id === myId} onClose={close} />}
              {asked?.kind === 'link' && <NewLink user={asked.user} onClose={close} onLink={showLink} />}
              {asked?.kind === 'off' && <SwitchOff user={asked.user} isMe={asked.user.user_id === myId} onClose={close} />}
            </div>
          )
        }}
      </QueryView>
      <Section title="What each role can do">
        <dl className="max-w-prose space-y-3">
          <div><dt className="font-semibold">Owner</dt><dd>Everything, also settings, team rules, accounts and backups.</dd></div>
          <div><dt className="font-semibold">Manager</dt><dd>Forecast, prices, staff with their hourly pay, schedules, promotions, feedback and results. No settings and no accounts.</dd></div>
          <div><dt className="font-semibold">Staff</dt><dd>Only their own shifts and notifications. Link the account to a name on the staff list, or they see no shifts.</dd></div>
        </dl>
      </Section>
      {link && <LinkDialog link={link} onClose={() => setLink(null)} />}
    </>
  )
}

type AccountsProps = {
  title: string; rows: UserAccount[]; users: UserAccount[]; myId: string
  staffName: (id: number | null) => string | undefined; onAsk: (asked: Asked) => void
}

function Accounts({ title, rows, users, myId, staffName, onAsk }: AccountsProps) {
  return (
    <Table
      caption={title}
      rows={rows}
      rowKey={(user) => user.user_id}
      columns={[
        {
          key: 'name',
          header: 'Name',
          render: (user) => (
            <div className="wrap-anywhere md:w-52">
              {nameOf(user)}{user.user_id === myId && ' (you)'}
              <span className="block text-small font-normal text-ink-soft">{user.email}</span>
              <span className="figures block text-small font-normal text-ink-soft">Added {formatDay(resortToday(new Date(user.created_at)))}</span>
            </div>
          ),
        },
        {
          key: 'role',
          header: 'Role',
          render: (user) => (
            <>
              {ROLE_NAMES[user.role]}
              {isLastOwner(user, users) && <span className="block max-w-52 text-small text-ink-soft">The only owner. This account cannot be switched off or get another role until there is a second owner.</span>}
            </>
          ),
        },
        {
          key: 'staff',
          header: 'On the staff list',
          render: (user) => user.staff_id !== null
            ? (staffName(user.staff_id) ?? `Staff number ${user.staff_id}`)
            : user.role === 'staff' ? <StatusText status="warn">Not linked, sees no shifts</StatusText> : 'Not linked',
        },
        { key: 'actions', header: 'Actions', bare: true, render: (user) => <Actions user={user} locked={isLastOwner(user, users)} onAsk={onAsk} /> },
      ]}
    />
  )
}

function Actions({ user, locked, onAsk }: { user: UserAccount; locked: boolean; onAsk: (asked: Asked) => void }) {
  const about = <span className="sr-only"> {nameOf(user)}</span>
  return (
    <div className="flex flex-wrap gap-2 max-md:pt-2 md:justify-end">
      <Button size="small" onClick={() => onAsk({ kind: 'edit', user })}>Edit{about}</Button>
      {user.is_active && <Button size="small" onClick={() => onAsk({ kind: 'link', user })}>New password link{about}</Button>}
      {!locked && <Button size="small" variant="quiet" onClick={() => onAsk({ kind: 'off', user })}>Switch {user.is_active ? 'off' : 'on'}{about}</Button>}
    </div>
  )
}

function SwitchOff({ user, isMe, onClose }: { user: UserAccount; isMe: boolean; onClose: () => void }) {
  const update = useUpdateUser()
  const done = useToast()
  const on = !user.is_active
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={`Switch ${on ? 'on' : 'off'} ${nameOf(user)}?`}
      confirmText={`Switch ${on ? 'on' : 'off'}`}
      busyText="Saving…"
      danger={!on}
      busy={update.isPending}
      error={update.error}
      onConfirm={() => update.mutate({ user_id: user.user_id, is_active: on }, { onSuccess: () => { done(`${nameOf(user)} is switched ${on ? 'on' : 'off'}.`); onClose() } })}
    >
      {on ? (
        <p>They can log in again as {ROLE_NAMES[user.role].toLowerCase()} with their old password. If they forgot it, make a new password link after this.</p>
      ) : isMe ? (
        <p>This is your own account. You lose access at once, and only another owner can switch it on again.</p>
      ) : (
        <p>They lose access at once, also where they are logged in now. Their shifts and their past changes stay. You can switch the account on again.</p>
      )}
    </ConfirmDialog>
  )
}

function NewLink({ user, onClose, onLink }: { user: UserAccount; onClose: () => void; onLink: (link: OneTimeLink) => void }) {
  const make = useResetLink()
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={`New password link for ${nameOf(user)}?`}
      confirmText="Make the link"
      busyText="Making the link…"
      busy={make.isPending}
      error={make.error}
      onConfirm={() => make.mutate(user.user_id, { onSuccess: ({ reset_link }) => onLink({ kind: 'password', name: nameOf(user), url: reset_link }) })}
    >
      <p>With this link they choose a new password. Use it when they forgot the old one, or when their invitation stopped working. The old password works until they use the link.</p>
      <p className="mt-2">The audit log keeps that you made it.</p>
    </ConfirmDialog>
  )
}
