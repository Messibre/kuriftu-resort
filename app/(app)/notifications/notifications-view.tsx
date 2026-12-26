'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs } from '@/components/ui/choice'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Notice } from '@/components/ui/notice'
import { PageHeader } from '@/components/ui/page'
import { EmptyState, QueryView } from '@/components/ui/states'
import { useToast } from '@/components/ui/toast'
import { errorMessage } from '@/lib/api/client'
import { useHydrated } from '@/lib/api/hooks'
import { useClearRead, useDeleteNotification, useMarkAllRead, useMarkRead, useNotifications } from '@/lib/api/notifications'
import type { Notification, Role } from '@/lib/api/types'
import { cx } from '@/lib/cx'
import { formatTimestamp, readableDays } from '@/lib/dates'
import { count } from '@/lib/format'
import { notificationLink } from './link'
import { Preferences } from './preferences'

const FIRST = 50
const MOST = 200

export function NotificationsView({ role }: { role: Role }) {
  const [tab, setTab] = useState<'list' | 'choose'>('list')
  return (
    <>
      <PageHeader title="Notifications" />
      <Tabs label="Notifications" value={tab} onChange={setTab} options={[{ value: 'list', label: 'Messages' }, { value: 'choose', label: 'What I get' }]}>
        {tab === 'list' ? <Messages role={role} /> : <Preferences />}
      </Tabs>
    </>
  )
}

function Messages({ role }: { role: Role }) {
  const [limit, setLimit] = useState(FIRST)
  const query = useNotifications(limit)
  const hydrated = useHydrated()
  const readAll = useMarkAllRead()
  const clear = useClearRead()
  const [clearing, setClearing] = useState(false)
  const done = useToast()
  return (
    <QueryView query={hydrated ? query : { ...query, data: undefined, isError: false }}>
      {({ unread, notifications }) =>
        notifications.length === 0 ? (
          <EmptyState title="No notifications">New ones show here and next to Notifications in the menu.</EmptyState>
        ) : (
          <div className="max-w-3xl">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="font-semibold">{unread === 0 ? 'You have read everything.' : `${unread} not read yet`}</p>
              <div className="flex flex-wrap gap-2">
                {unread > 0 && (
                  <Button size="small" busy={readAll.isPending} onClick={() => readAll.mutate(undefined, { onSuccess: () => done('All notifications are marked as read.') })}>
                    Mark all as read
                  </Button>
                )}
                {notifications.length > unread && <Button size="small" onClick={() => setClearing(true)}>Delete the read ones</Button>}
              </div>
            </div>
            {readAll.isError && <Notice tone="error">{errorMessage(readAll.error)}</Notice>}
            <ul>
              {notifications.map((item) => <Message key={item.id} item={item} role={role} />)}
            </ul>
            {notifications.length === FIRST && limit === FIRST && (
              <div className="mt-4"><Button onClick={() => setLimit(MOST)}>Show older ones</Button></div>
            )}
            {notifications.length === MOST && <p className="mt-4 text-small text-ink-soft">This list stops at the newest {MOST}. Delete some to see older ones.</p>}
            <ConfirmDialog
              open={clearing}
              onClose={() => setClearing(false)}
              title="Delete all notifications you have read?"
              confirmText="Delete read notifications"
              busyText="Deleting…"
              danger
              busy={clear.isPending}
              error={clear.error}
              onConfirm={() => clear.mutate(undefined, {
                onSuccess: ({ removed }) => {
                  done(`${count(removed, 'read notification')} deleted.`)
                  setClearing(false)
                },
              })}
            >
              <p>Only yours are deleted, and only the ones you have read. {unread > 0 && 'The ones you have not read stay.'}</p>
            </ConfirmDialog>
          </div>
        )
      }
    </QueryView>
  )
}

function Message({ item, role }: { item: Notification; role: Role }) {
  const read = useMarkRead()
  const remove = useDeleteNotification()
  const [deleting, setDeleting] = useState(false)
  const done = useToast()
  const href = notificationLink(item.related_url, role)
  const problem = read.error
  return (
    <li className={cx('border-b border-line border-l-4 py-4 pl-4', item.is_read ? 'border-l-transparent' : 'border-l-lake')}>
      <p className={cx(!item.is_read && 'font-semibold')}>
        {!item.is_read && <span className="mr-2 text-small font-semibold text-lake">New</span>}
        {href ? (
          <Link href={href} prefetch={false} className="link inline-block py-0.5" onClick={() => !item.is_read && read.mutate(item.id)}>{item.title}</Link>
        ) : (
          item.title
        )}
      </p>
      <p>{readableDays(item.message)}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4">
        <p className="figures text-small text-ink-soft">{formatTimestamp(item.created_at)}</p>
        <div className="flex flex-wrap gap-1 max-sm:-ml-3">
          {!item.is_read && (
            <Button size="small" variant="quiet" busy={read.isPending} onClick={() => read.mutate(item.id)}>Mark as read<span className="sr-only">: {item.title}</span></Button>
          )}
          <Button size="small" variant="quiet" onClick={() => setDeleting(true)}>Delete<span className="sr-only">: {item.title}</span></Button>
        </div>
      </div>
      {problem && <Notice tone="error">{errorMessage(problem)}</Notice>}
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this notification?"
        confirmText="Delete notification"
        busyText="Deleting…"
        danger
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate(item.id, { onSuccess: () => { done('The notification is deleted.'); setDeleting(false) } })}
      >
        <p>“{item.title}” is deleted for you only.</p>
      </ConfirmDialog>
    </li>
  )
}
