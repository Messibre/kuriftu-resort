'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { StatusText } from '@/components/ui/labels'
import { Section } from '@/components/ui/page'
import { QueryView } from '@/components/ui/states'
import { useToast } from '@/components/ui/toast'
import { useDownloadBackup, useSystem } from '@/lib/api/settings'

const PARTS = [
  { key: 'api', name: 'Server' },
  { key: 'database', name: 'Database' },
  { key: 'model', name: 'Forecast' },
  { key: 'assistant', name: 'Assistant' },
  { key: 'email', name: 'Email' },
] as const
const WORDS = { ok: { mark: 'ok', text: 'Works' }, off: { mark: 'neutral', text: 'Off' }, error: { mark: 'bad', text: 'Problem' } } as const

export function System() {
  const query = useSystem()
  return (
    <Section title="Is everything working?" actions={query.data && <Button size="small" busy={query.isFetching} busyText="Checking…" onClick={() => void query.refetch()}>Check again</Button>}>
      <QueryView query={query}>
        {(system) => (
          <dl className="-mt-2 max-w-3xl">
            {PARTS.map(({ key, name }) => (
              <div key={key} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 border-b border-line py-2.5 sm:grid-cols-[9rem_7rem_minmax(0,1fr)]">
                <dt className="font-semibold">{name}</dt>
                <dd><StatusText status={WORDS[system[key].status].mark}>{WORDS[system[key].status].text}</StatusText></dd>
                <dd className="text-small max-sm:col-start-2 wrap-anywhere">{system[key].message}</dd>
              </div>
            ))}
          </dl>
        )}
      </QueryView>
    </Section>
  )
}

export function Backup() {
  const [asking, setAsking] = useState(false)
  const backup = useDownloadBackup()
  const done = useToast()
  return (
    <Section title="Backup">
      <p className="mb-4 max-w-prose">
        One file with rooms, prices, staff, shifts, promotions, feedback, settings, accounts and the audit log. Passwords, notifications and assistant messages are not in it.
      </p>
      <Button onClick={() => setAsking(true)}>Download a full backup</Button>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Download private data?"
        confirmText="Download backup"
        busyText="Making the file…"
        busy={backup.isPending}
        error={backup.error}
        onConfirm={() => backup.mutate(undefined, { onSuccess: (name) => { done(`Downloaded ${name}.`); setAsking(false) } })}
      >
        <p>The file holds names, emails and pay of your staff, and names and comments of guests. Anyone who has the file can read it.</p>
        <ul className="mt-3 ml-5 list-disc space-y-1">
          <li>Keep it in a safe place, not on a shared computer.</li>
          <li>Do not send it by email or chat.</li>
          <li>The audit log keeps your name and the time of this download.</li>
        </ul>
      </ConfirmDialog>
    </Section>
  )
}
