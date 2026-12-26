'use client'
import { Field, Select, Switch } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { QueryView } from '@/components/ui/states'
import { useToast } from '@/components/ui/toast'
import { errorMessage } from '@/lib/api/client'
import { useNotificationPreferences, useSaveNotificationPreferences } from '@/lib/api/notifications'
import type { NotificationPreference } from '@/lib/api/types'

export function Preferences() {
  const query = useNotificationPreferences()
  return (
    <QueryView query={query}>
      {({ preferences, email_available }) => (
        <div className="max-w-2xl">
          <p className="mb-4">Choose what you want to hear about. Each change is saved at once and is only for you.</p>
          {!email_available && (
            <Notice title="Emails are not set up">
              Notifications come only here on the website. Nothing is sent by email{preferences.some((item) => item.channel === 'email') && ', also for the kinds where you chose email before'}.
            </Notice>
          )}
          <ul className="mt-2">
            {preferences.map((item) => <Preference key={item.notification_type} item={item} emailAvailable={email_available} />)}
          </ul>
        </div>
      )}
    </QueryView>
  )
}

function Preference({ item, emailAvailable }: { item: NotificationPreference; emailAvailable: boolean }) {
  const save = useSaveNotificationPreferences()
  const done = useToast()
  const change = (next: Partial<NotificationPreference>, text: string) => {
    if (save.isPending) return
    save.mutate({ preferences: [{ ...item, ...next }] }, { onSuccess: () => done(text) })
  }
  return (
    <li className="border-b border-line py-2">
      <Switch
        label={item.label}
        checked={item.is_enabled}
        onChange={(is_enabled) => change({ is_enabled }, `${item.label}: ${is_enabled ? 'on' : 'off'}.`)}
      />
      {emailAvailable && item.is_enabled && (
        <div className="max-w-xs pb-2">
          <Field label="Where">
            <Select
              value={item.channel}
              onChange={(channel) => change({ channel: channel as NotificationPreference['channel'] }, `${item.label}: ${channel === 'email' ? 'by email' : 'on the website'}.`)}
              options={[{ value: 'in_app', label: 'On this website' }, { value: 'email', label: 'By email, not on the website' }]}
            />
          </Field>
        </div>
      )}
      {save.isPending && <p role="status" className="text-small text-ink-soft">Saving…</p>}
      {save.isError && <Notice tone="error" title="Not saved">{errorMessage(save.error)}</Notice>}
    </li>
  )
}
