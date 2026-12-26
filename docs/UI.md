# Building a page

## Start

Each page has two files. `app/(app)/<page>/page.tsx` is already there: it checks the role and sets the title. Put the working part
in `app/(app)/<page>/<page>-view.tsx` with `'use client'`, and pass it `me.today`, `me.currency` or `me.role` when needed.

```tsx
// page.tsx
export default async function PromotionsPage() {
  const me = await requireRole('owner', 'manager')
  return <PromotionsView today={me.today} />
}

// promotions-view.tsx
'use client'
export function PromotionsView({ today }: { today: string }) {
  const query = usePromotions()
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHeader title="Promotions" actions={<Button variant="primary" onClick={() => setAdding(true)}>Add promotion</Button>} />
      <QueryView query={query}>
        {({ promotions }) => promotions.length === 0 ? <EmptyState title="No promotions yet" /> : <Table … />}
      </QueryView>
      {adding && <AddPromotion today={today} onClose={() => setAdding(false)} />}
    </>
  )
}

// a form
const add = useAddPromotion()
const done = useToast()
const [title, setTitle] = useState('')
const [discount, setDiscount] = useState('')
const [problems, setProblems] = useState<Record<string, string | undefined>>({})
const errors = { ...fieldErrors(add.error), ...problems }

const save = () => {
  const percent = readNumber(discount, { label: 'the discount', min: 1, max: 100 })
  setProblems({ discount_percent: percent.error })
  if (percent.value === null) return
  add.mutate({ title, discount_percent: percent.value, … }, {
    onSuccess: () => { done(`Promotion ${title} added.`); onClose() },
  })
}
<Field label="Name" error={errors.title}><Input value={title} onChange={setTitle} /></Field>
<Field label="Discount" error={errors.discount_percent}><NumberInput value={discount} onChange={setDiscount} unit="%" /></Field>
{add.isError && <Notice tone="error" title="Not saved">{errorMessage(add.error)}</Notice>}
<Button variant="primary" busy={add.isPending} onClick={save}>Save promotion</Button>
```

## Every state

| State | What to do |
|---|---|
| Loading, slow, failed, old data after a failed refresh | `QueryView` around each part that has its own request |
| Empty | `EmptyState` with the next step |
| Something is not set up | `SetupNotice missing={data.missing} canFix={role === 'owner'}` |
| No permission, not logged in, API asleep on page load | `requireRole` and the layout do it |
| Offline | the shell shows a banner; a save fails with a clear message |
| Save failed | keep the dialog open and every typed value; show `Notice` next to the button and field errors in `Field` |
| Saved | close the form, then `useToast()` in `onSuccess`, never before |

Hooks for every endpoint are in `lib/api/<area>.ts`. A change refreshes the areas it touches, so do not copy server data into state.
Hooks keep the last data while a new range loads. `QueryView` dims it.

## Parts

`@/components/ui/…`

| File | Part and props |
|---|---|
| `page` | `PageHeader` title, intro?, actions? · `Section` title, note?, actions?, id? · `Columns` (two sections side by side) · `Figure` label, value, children (source) |
| `button` | `Button` variant: primary, secondary, quiet, danger; size: normal, small; busy, busyText, icon, wide · `LinkButton` href + same look |
| `field` | `Field` label, hint?, error?, optional? around one of: `Input`, `PasswordInput`, `NumberInput` (unit?, whole?), `Textarea`, `Select` (options, placeholder?), `DateInput`. All take `value: string` and `onChange(value)`. · `Checkbox`, `Switch` label, hint?, checked, onChange |
| `dialog` | `Dialog` open, onClose, title, actions?, place: center or side · `ConfirmDialog` open, onClose, title, confirmText, danger?, busy, error, onConfirm |
| `table` | `Table` caption, columns `{key, header, render, align?, bare?}`, rows, rowKey, phone: list or scroll. The first column is the name of the row. |
| `choice` | `SegmentedControl`, `Tabs` label, options, value, onChange |
| `notice` | `Notice` tone: info, warn, error; title?, action? · `SetupNotice` missing, canFix |
| `states` | `QueryView`, `EmptyState`, `ErrorState`, `Skeleton`, `SlowNotice`, `useOnline` |
| `labels` | `SourceLabel` source: actual, forecast, manager; date · `StatusText` status: ok, neutral, warn, bad |
| `range` | `RangePicker` value, onChange, min?, max? · `ExportMenu` kind, range |
| `range-chart` | `RangeChart` title, points `{date, value, lower?, upper?, source, note?}`, format, capacity? Table view and keyboard are built in. |
| `toast` | `useToast()` gives `done(text)` |

`lib/dates`: `formatDay(day, 'long' | 'medium' | 'day' | 'short')`, `formatEthiopian`, `formatRange`, `formatTimestamp`, `readableDays`, `addDays`,
`startOfWeek`, `daysInRange`. Days are always `YYYY-MM-DD` text. Never use `new Date('2026-12-26')` or the day of the phone. Use `me.today`.

`lib/format`: `money(value, currency, empty)`, `rooms`, `percent` (0 to 100), `share` (0 to 1, only for `ModelInfo.metrics`), `number`, `count`,
`departmentName`, `ROLE_NAMES`, `DEMAND_NAMES`, `readNumber`. `lib/audit-text`: `auditSentence`, `actorName`, `fieldName`, `auditValue`.

## Do

- Put a source and a date next to every number: `SourceLabel`, or a table column.
- Say "Not set", "No data" or "Not enough data yet" when a value is `null`.
- Name the action on the button: "Publish 42 shifts", not "OK".
- Ask with `ConfirmDialog` before deleting or publishing.
- Check at 360, 390, 768 and 1440 px, and with the keyboard only.

## Do not

- No `style={…}`: the security policy blocks it in server HTML. Use classes, or SVG attributes for sizes that depend on data.
- No cards in cards, rows of equal number boxes, coloured pills, or icons without a meaning.
- No new colour or text size. No shadow. No `localStorage`.
- No success message before the server answered. No number the API did not send.
- No new address in the browser code without adding it to `lib/server/allowlist.ts` and the contract.
