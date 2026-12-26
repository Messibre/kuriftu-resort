'use client'
import { createContext, useContext, useId, useState, type ComponentProps, type ReactNode } from 'react'
import { cx } from '@/lib/cx'
import { formatDay, formatEthiopian, isDay } from '@/lib/dates'

type FieldContext = { id: string; describedBy?: string; invalid: boolean; required: boolean }
const Context = createContext<FieldContext | null>(null)

type FieldProps = {
  label: string
  hint?: ReactNode
  /** What is wrong, in simple words. Usually fieldErrors(mutation.error).name */
  error?: string | null
  optional?: boolean
  children: ReactNode
}

/** Gives the input inside it a label, a hint and an error that screen readers announce. */
export function Field({ label, hint, error, optional = false, children }: FieldProps) {
  const id = useId()
  const describedBy = cx(hint ? `${id}-hint` : null, error ? `${id}-error` : null) || undefined
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block font-semibold">
        {label}
        {optional && <span className="font-normal text-ink-soft"> (optional)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mb-1.5 text-small text-ink-soft">
          {hint}
        </p>
      )}
      <Context.Provider value={{ id, describedBy, invalid: Boolean(error), required: !optional }}>{children}</Context.Provider>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-small font-semibold text-bad">
          {error}
        </p>
      )}
    </div>
  )
}

function useFieldProps() {
  const field = useContext(Context)
  if (!field) return {}
  return {
    id: field.id,
    'aria-describedby': field.describedBy,
    'aria-invalid': field.invalid || undefined,
    'aria-required': field.required || undefined,
  }
}

const box =
  'block min-h-11 w-full min-w-0 rounded border border-edge bg-sheet px-3 py-2 text-base text-ink disabled:bg-sand aria-invalid:border-2 aria-invalid:border-bad'

type Plain<Tag extends 'input' | 'textarea' | 'select'> = Omit<ComponentProps<Tag>, 'className' | 'onChange' | 'value' | 'id'> & {
  value: string
  onChange: (value: string) => void
}

export function Input({ onChange, ...rest }: Plain<'input'>) {
  return <input {...useFieldProps()} {...rest} className={box} onChange={(event) => onChange(event.target.value)} />
}

export function PasswordInput({ onChange, ...rest }: Plain<'input'>) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <input
        {...useFieldProps()}
        {...rest}
        type={visible ? 'text' : 'password'}
        autoCapitalize="none"
        spellCheck={false}
        className={cx(box, 'pr-20')}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        aria-pressed={visible}
        aria-label="Show password"
        className="absolute inset-y-0 right-0 min-w-16 px-3 text-small font-semibold text-lake"
        onClick={() => setVisible(!visible)}
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}

/** Keeps the typed text. Read it with readNumber() from lib/format when the form is sent. */
export function NumberInput({ onChange, unit, whole = false, ...rest }: Plain<'input'> & { unit?: string; whole?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <input
        {...useFieldProps()}
        autoComplete="off"
        {...rest}
        type="text"
        inputMode={whole ? 'numeric' : 'decimal'}
        className={cx(box, 'figures max-w-40')}
        onChange={(event) => onChange(event.target.value)}
      />
      {unit && <span className="text-ink-soft">{unit}</span>}
    </div>
  )
}

export function Textarea({ onChange, rows = 3, ...rest }: Plain<'textarea'>) {
  return <textarea {...useFieldProps()} rows={rows} {...rest} className={box} onChange={(event) => onChange(event.target.value)} />
}

export function Select({ onChange, options, placeholder, ...rest }: Plain<'select'> & { options: { value: string; label: string }[]; placeholder?: string }) {
  return (
    <select {...useFieldProps()} {...rest} className={box} onChange={(event) => onChange(event.target.value)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

/** The date picker of the phone or computer, with both calendars written below. */
export function DateInput({ onChange, value, ...rest }: Plain<'input'>) {
  return (
    <div>
      <input {...useFieldProps()} {...rest} type="date" value={value} className={cx(box, 'figures max-w-56')} onChange={(event) => onChange(event.target.value)} />
      <p className="mt-1 min-h-5 text-small text-ink-soft" aria-live="polite">
        {isDay(value) && value >= '1900' ? `${formatDay(value)} · ${formatEthiopian(value)}` : ''}
      </p>
    </div>
  )
}

type TickProps = { label: ReactNode; hint?: ReactNode; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }

export function Checkbox({ label, hint, checked, onChange, disabled }: TickProps) {
  const id = useId()
  return (
    <div className="flex min-h-11 items-start gap-3 py-2">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-0.5 size-5 shrink-0 accent-lake"
        onChange={(event) => onChange(event.target.checked)}
      />
      <div>
        <label htmlFor={id} className="block">
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="text-small text-ink-soft">
            {hint}
          </p>
        )}
      </div>
    </div>
  )
}

/** For a setting that is saved at once. In a form with a Save button use Checkbox. */
export function Switch({ label, hint, checked, onChange, disabled }: TickProps) {
  const id = useId()
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-2">
      <div>
        <span id={id}>{label}</span>
        {hint && (
          <p id={`${id}-hint`} className="text-small text-ink-soft">
            {hint}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        disabled={disabled}
        className="flex min-h-11 shrink-0 items-center gap-2 text-small font-semibold disabled:opacity-60"
        onClick={() => onChange(!checked)}
      >
        <span aria-hidden className="w-6 text-right">
          {checked ? 'On' : 'Off'}
        </span>
        <span aria-hidden className={cx('flex h-6 w-11 items-center rounded-full border-2 px-0.5', checked ? 'justify-end border-lake bg-lake' : 'border-edge bg-sheet')}>
          <span className={cx('size-4 rounded-full', checked ? 'bg-white' : 'bg-edge')} />
        </span>
      </button>
    </div>
  )
}
