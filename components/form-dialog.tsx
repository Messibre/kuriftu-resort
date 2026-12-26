'use client'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Notice } from '@/components/ui/notice'
import { errorMessage } from '@/lib/api/client'

type FormDialogProps = {
  title: string
  onClose: () => void
  /** Says what happens: "Add promotion", not "OK". */
  saveText: string
  onSave: () => void
  busy: boolean
  error: unknown
  place?: 'center' | 'side'
  children: ReactNode
}

/** A form in a dialog. It stays open with everything that was typed until the server says it is saved. */
export function FormDialog({ title, onClose, saveText, onSave, busy, error, place, children }: FormDialogProps) {
  const form = useRef<HTMLFormElement>(null)
  const id = useId()
  const goToProblem = () => form.current?.querySelector<HTMLElement>('[aria-invalid=true], [data-invalid] input')?.focus()
  useEffect(() => {
    if (error) goToProblem()
  }, [error])
  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      place={place}
      actions={
        <>
          {error ? (
            <div className="w-full">
              <Notice tone="error" title="Not saved">{errorMessage(error)}</Notice>
            </div>
          ) : null}
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form={id} variant="primary" busy={busy}>{saveText}</Button>
        </>
      }
    >
      <form
        ref={form}
        id={id}
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (busy) return
          onSave()
          requestAnimationFrame(goToProblem)
        }}
      >
        {children}
      </form>
    </Dialog>
  )
}

/** One question with several boxes to tick or choose from. */
export function FieldGroup({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  const id = useId()
  return (
    <fieldset className="min-w-0" data-invalid={error ? true : undefined} aria-describedby={error ? id : undefined}>
      <legend className="mb-1 font-semibold">{label}</legend>
      {hint && <p className="mb-1.5 text-small text-ink-soft">{hint}</p>}
      {children}
      {error && <p id={id} role="alert" className="mt-1.5 text-small font-semibold text-bad">{error}</p>}
    </fieldset>
  )
}
