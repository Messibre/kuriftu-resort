'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { StatusText } from '@/components/ui/labels'
import { Notice } from '@/components/ui/notice'
import { Section } from '@/components/ui/page'
import { EmptyState, QueryView } from '@/components/ui/states'
import { Table } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { useModel } from '@/lib/api/forecast'
import { useActivateModel, useRollbackModel } from '@/lib/api/settings'
import type { ModelInfo } from '@/lib/api/types'
import { formatRange, formatTimestamp } from '@/lib/dates'
import { count, number, share } from '@/lib/format'

const STATUS = {
  current: { mark: 'ok', text: 'In use' },
  previous: { mark: 'neutral', text: 'Used before' },
  candidate: { mark: 'neutral', text: 'New, not used yet' },
  rejected: { mark: 'bad', text: 'Refused' },
} as const

type Asked = { version: string; back: boolean }

export function Models() {
  const query = useModel()
  const [asked, setAsked] = useState<Asked | null>(null)
  return (
    <Section title="Forecast model" note="The part that guesses how many rooms will be sold. It is trained again on its own with new real numbers.">
      <QueryView query={query}>
        {({ current, versions }) => {
          const others = versions.filter((item) => item.version !== current?.version)
          const before = others.filter((item) => item.status === 'previous').sort((a, b) => (b.activated_at ?? '').localeCompare(a.activated_at ?? ''))[0]
          return (
            <div className="space-y-6">
              {current ? <Current model={current} /> : <EmptyState title="No forecast model yet">The forecast starts after the first training. Until then no number is shown.</EmptyState>}
              {before && (
                <Button onClick={() => setAsked({ version: before.version, back: true })}>Go back to the one before</Button>
              )}
              {others.length > 0 && <Others models={others} onUse={(version) => setAsked({ version, back: false })} />}
              {asked && <Switch asked={asked} onClose={() => setAsked(null)} onRefused={() => void query.refetch()} />}
            </div>
          )
        }}
      </QueryView>
    </Section>
  )
}

function Current({ model }: { model: ModelInfo }) {
  const { metrics } = model
  const better = metrics.wape < metrics.baseline_wape
  return (
    <div className="space-y-4">
      {metrics.data_is_invented && (
        <Notice tone="warn" title="This model learned from invented numbers">Use it only to try the website. Do not plan with it until it is trained with real rooms.</Notice>
      )}
      <p className="text-section font-semibold wrap-anywhere">{model.version}</p>
      <p className="max-w-prose">
        In tests on past days it was off by {share(metrics.wape)} on average ({number(metrics.mae)} rooms a day). A simple guess, “{metrics.baseline_name}”, was off by{' '}
        {share(metrics.baseline_wape)}. {better ? 'The model is better than the simple guess.' : 'The model is not better than the simple guess, so be careful with it.'}
      </p>
      <dl className="grid max-w-prose gap-x-6 gap-y-1 text-small sm:grid-cols-[12rem_minmax(0,1fr)]">
        <dt className="text-ink-soft">Inside the likely range</dt><dd>{share(metrics.coverage)} of the test days</dd>
        <dt className="text-ink-soft">Learned from</dt><dd className="figures">{count(model.row_count, 'day')}, {formatRange(model.data_from, model.data_to)}</dd>
        <dt className="text-ink-soft">Trained</dt><dd className="figures">{formatTimestamp(model.trained_at)}</dd>
        {model.activated_at && <><dt className="text-ink-soft">In use since</dt><dd className="figures">{formatTimestamp(model.activated_at)}</dd></>}
      </dl>
    </div>
  )
}

function Others({ models, onUse }: { models: ModelInfo[]; onUse: (version: string) => void }) {
  return (
    <div>
      <h3 className="mb-1 text-base">Other versions</h3>
      <Table
        caption="Other versions of the forecast model"
        rows={models}
        rowKey={(model) => model.version}
        columns={[
          { key: 'version', header: 'Version', render: (model) => <span className="wrap-anywhere">{model.version}</span> },
          { key: 'trained', header: 'Trained', render: (model) => <span className="figures">{formatTimestamp(model.trained_at)}</span> },
          { key: 'error', header: 'Off by, in tests', align: 'right', render: (model) => share(model.metrics.wape) },
          { key: 'baseline', header: 'Simple guess', align: 'right', render: (model) => share(model.metrics.baseline_wape) },
          {
            key: 'status',
            header: 'Status',
            render: (model) => (
              <>
                <StatusText status={STATUS[model.status].mark}>{STATUS[model.status].text}</StatusText>
                {model.note && <span className="block text-small">{model.status === 'rejected' ? `Why: ${model.note}.` : model.note}</span>}
              </>
            ),
          },
          {
            key: 'use',
            header: 'Use',
            bare: true,
            align: 'right',
            render: (model) => model.status !== 'rejected' && <Button size="small" onClick={() => onUse(model.version)}>Use this version<span className="sr-only">: {model.version}</span></Button>,
          },
        ]}
      />
    </div>
  )
}

function Switch({ asked: { version, back }, onClose, onRefused }: { asked: Asked; onClose: () => void; onRefused: () => void }) {
  const activate = useActivateModel()
  const rollback = useRollbackModel()
  const change = back ? rollback : activate
  const done = useToast()
  const answer = { onSuccess: () => { done(`${version} is in use now.`); onClose() }, onError: onRefused }
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={back ? 'Go back to the model before?' : 'Use this model?'}
      confirmText={back ? 'Go back' : 'Use this version'}
      busyText="Testing the model…"
      busy={change.isPending}
      error={change.error}
      onConfirm={() => (back ? rollback.mutate(undefined, answer) : activate.mutate(version, answer))}
    >
      <p className="font-semibold wrap-anywhere">{version}</p>
      <p className="mt-2">The forecast, busy days, suggested prices and team sizes change at once for everyone. Numbers that a manager set stay.</p>
      <p className="mt-2">The server tests the model first. If the test fails, the model in use now stays.</p>
    </ConfirmDialog>
  )
}
