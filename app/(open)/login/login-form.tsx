'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input, PasswordInput } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { SlowNotice } from '@/components/ui/states'
import { usePost } from '@/lib/use-form'

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // A full page load, so nothing from a person who was logged in before stays in memory.
  const { busy, send, fields, message } = usePost('/auth/login', () => window.location.replace(next))
  return (
    <form noValidate method="post" className="space-y-5" onSubmit={(event) => send(event, { email, password })}>
      <h1 className="text-title">Log in</h1>
      <Field label="Email" error={fields.email}>
        <Input type="email" name="email" autoComplete="username" autoCapitalize="none" spellCheck={false} value={email} onChange={setEmail} />
      </Field>
      <Field label="Password" error={fields.password}>
        <PasswordInput name="password" autoComplete="current-password" value={password} onChange={setPassword} />
      </Field>
      {message && <Notice tone="error">{message}</Notice>}
      {busy && <SlowNotice />}
      <Button type="submit" variant="primary" wide busy={busy} busyText="Logging in…">
        Log in
      </Button>
      <p>
        <Link href="/forgot-password" className="link inline-block py-2">I forgot my password</Link>
      </p>
      <p className="border-t border-line pt-4 text-small text-ink-soft">No account? The owner of the resort can invite you.</p>
    </form>
  )
}
