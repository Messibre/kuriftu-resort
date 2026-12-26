import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from '@/lib/cx'

type Look = { variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; size?: 'normal' | 'small' }

function look({ variant = 'secondary', size = 'normal' }: Look) {
  return cx(
    'inline-flex items-center justify-center gap-2 rounded border font-semibold transition-colors select-none',
    'disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-70',
    size === 'normal' ? 'min-h-11 px-4 py-2' : 'min-h-9 px-3 py-1 text-small pointer-coarse:min-h-11',
    variant === 'primary' && 'border-lake bg-lake text-white hover:border-lake-deep hover:bg-lake-deep',
    variant === 'secondary' && 'border-edge bg-sheet text-ink hover:bg-sand',
    variant === 'quiet' && 'border-transparent bg-transparent text-lake underline decoration-1 underline-offset-4 hover:bg-sand',
    variant === 'danger' && 'border-bad bg-bad text-white hover:opacity-90',
  )
}

type ButtonProps = Omit<ComponentProps<'button'>, 'className'> &
  Look & {
    /** Shows this text while the server works, and stops a second click. */
    busy?: boolean
    busyText?: string
    icon?: ReactNode
    wide?: boolean
  }

export function Button({ variant, size, busy = false, busyText = 'Saving…', icon, wide, type = 'button', children, onClick, ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(look({ variant, size }), wide && 'w-full')}
      aria-disabled={busy || undefined}
      onClick={busy ? (event) => event.preventDefault() : onClick}
      {...rest}
    >
      {icon}
      {busy ? busyText : children}
    </button>
  )
}

export function LinkButton({ variant, size, icon, children, ...rest }: Omit<ComponentProps<typeof Link>, 'className'> & Look & { icon?: ReactNode }) {
  return (
    <Link prefetch={false} className={look({ variant, size })} {...rest}>
      {icon}
      {children}
    </Link>
  )
}
