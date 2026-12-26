'use client'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { errorMessage } from '@/lib/api/client'
import { cx } from '@/lib/cx'
import { Button } from './button'
import { Notice } from './notice'

type DialogProps = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Buttons at the bottom. They stay in view on a phone. */
  actions?: ReactNode
  /** side: a panel on the right, for longer forms. */
  place?: 'center' | 'side'
  /** Asks this before closing with Escape or Close, for things that cannot be seen again. Typed text is always asked about. */
  closeQuestion?: string
}

/** The browser's own dialog: it keeps the keyboard inside, closes with Escape and gives focus back. */
export function Dialog(props: DialogProps) {
  return props.open ? <OpenDialog {...props} /> : null
}

function OpenDialog({ onClose, title, children, actions, place = 'center', closeQuestion }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const typedIn = useRef(new Set<EventTarget>())
  const [question, setQuestion] = useState<string | null>(null)
  const questionBox = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (question === null) return
    const field = document.activeElement
    questionBox.current?.querySelector<HTMLElement>('button:last-of-type')?.focus()
    return () => {
      if (field instanceof HTMLElement && field.isConnected) field.focus()
    }
  }, [question])
  const tryToClose = () => {
    const typed = [...typedIn.current].some((field) => field instanceof HTMLElement && field.isConnected)
    const ask = closeQuestion ?? (typed ? 'What you typed is not saved.' : null)
    if (ask && question === null) setQuestion(ask)
    else if (question !== null) setQuestion(null)
    else onClose()
  }

  useEffect(() => {
    const dialog = ref.current
    const before = document.activeElement
    if (dialog && !dialog.open) dialog.showModal()
    return () => {
      dialog?.close()
      if (before instanceof HTMLElement && before.isConnected) before.focus()
      // The button that opened this may disappear a moment later, for example after a delete. Do not lose the place then.
      const watch = setInterval(() => {
        if (document.activeElement === document.body && !before?.isConnected) document.getElementById('content')?.focus({ preventScroll: true })
      }, 300)
      setTimeout(() => clearInterval(watch), 5000)
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={cx(
        'm-0 max-w-none bg-sheet p-0 text-ink',
        'max-sm:mt-auto max-sm:max-h-[92dvh] max-sm:w-full max-sm:rounded-t',
        place === 'center' ? 'sm:m-auto sm:max-h-[88dvh] sm:w-[32rem] sm:rounded' : 'sm:ml-auto sm:h-dvh sm:max-h-none sm:w-[30rem]',
      )}
      onCancel={(event) => {
        event.preventDefault()
        tryToClose()
      }}
    >
      <div className={cx('flex max-h-[inherit] flex-col', place === 'side' && 'sm:h-full')}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3">
          <h2 id={titleId} className="pt-2 text-section">
            {title}
          </h2>
          <Button variant="quiet" onClick={tryToClose}>
            Close
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4" onInput={(event) => typedIn.current.add(event.target)}>{children}</div>
        {question !== null && (
          <div ref={questionBox} role="alertdialog" aria-label="Close this?" className="border-t border-line px-5 py-3">
            <p className="font-semibold">{question} Close anyway?</p>
            <div className="mt-3 flex flex-wrap justify-end gap-3">
              <Button onClick={onClose}>Close anyway</Button>
              <Button variant="primary" onClick={() => setQuestion(null)}>Go back</Button>
            </div>
          </div>
        )}
        {actions && question === null && <div className="flex flex-wrap justify-end gap-3 border-t border-line px-5 py-3">{actions}</div>}
      </div>
    </dialog>
  )
}

type ConfirmProps = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Says what happens: "Delete event", not "OK". */
  confirmText: string
  busyText?: string
  danger?: boolean
  busy?: boolean
  error?: unknown
  onConfirm: () => void
}

export function ConfirmDialog({ open, onClose, title, children, confirmText, busyText = 'Working…', danger = false, busy, error, onConfirm }: ConfirmProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} busy={busy} busyText={busyText} onClick={onConfirm}>
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>{children}</div>
        {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}
      </div>
    </Dialog>
  )
}
