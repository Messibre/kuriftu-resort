'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { usePost } from '@/lib/use-form'

export function ForgotForm() {
  const [email, setEmail] = useState('')
  const [asked, setAsked] = useState(false)
  const { busy, send, fields, message } = usePost('/auth/forgot', () => setAsked(true))
  const back = <Link href="/login" className="link inline-block py-2">Back to log in</Link>

  if (asked) {
    return (
      <div className="space-y-4" role="status">
        <h1 className="text-title">Check your email</h1>
        <p>If {email} has an account here, a link to choose a new password is on its way.</p>
        <p>No email after 10 minutes? Look in your spam folder. Then ask the owner: the owner can make a password link for you at once.</p>
        {back}
      </div>
    )
  }
  return (
    <form noValidate method="post" className="space-y-5" onSubmit={(event) => send(event, { email })}>
      <h1 className="text-title">Forgot your password?</h1>
      <p>The fastest way is to ask the owner for a new password link. You can also ask for an email.</p>
      <Field label="Email" error={fields.email}>
        <Input type="email" name="email" autoComplete="username" autoCapitalize="none" spellCheck={false} value={email} onChange={setEmail} />
      </Field>
      {message && <Notice tone="error">{message}</Notice>}
      <Button type="submit" variant="primary" wide busy={busy} busyText="Asking…">Send me an email</Button>
      {back}
    </form>
  )
}
