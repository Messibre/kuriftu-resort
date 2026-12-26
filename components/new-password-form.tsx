'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, PasswordInput } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { MIN_PASSWORD, passwordProblem } from '@/lib/password'
import { usePost } from '@/lib/use-form'

type Props = { type: 'invite' | 'recovery'; token: string | null; loggedIn: boolean }

export function NewPasswordForm({ type, token: fromAddress, loggedIn }: Props) {
  // Kept here only. The address bar and the browser history lose it at once.
  const [token] = useState(fromAddress)
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [problems, setProblems] = useState<{ password?: string; again?: string }>({})
  const { busy, send, fields, message } = usePost('/auth/set-password', () => window.location.replace('/'))
  useEffect(() => window.history.replaceState(null, '', window.location.pathname), [])

  if (!token || fields.token) {
    return (
      <div className="space-y-4">
        <h1 className="text-title">{token ? 'This link does not work any more' : 'This link is not complete'}</h1>
        <p>
          {token
            ? 'A link works once and only for a short time. Ask the owner for a new one.'
            : 'Open the link from your message again. If it still does not work, ask the owner for a new one.'}
        </p>
        <Link href="/login" className="link inline-block py-2">Back to log in</Link>
      </div>
    )
  }
  return (
    <form
      noValidate
      method="post"
      className="space-y-5"
      onSubmit={(event) => {
        const found = {
          password: passwordProblem(password) ?? undefined,
          again: again === password ? undefined : 'The two passwords are not the same.',
        }
        setProblems(found)
        if (found.password || found.again) return event.preventDefault()
        void send(event, { type, token, password })
      }}
    >
      <h1 className="text-title">{type === 'invite' ? 'Welcome. Choose your password' : 'Choose a new password'}</h1>
      {loggedIn && <Notice tone="warn" title="Somebody is logged in in this browser">This link is for the person who got it. When you save, that login ends here and the person of this link is logged in.</Notice>}
      <div>
        <p>A good password:</p>
        <ul className="ml-5 list-disc">
          <li>has {MIN_PASSWORD} characters or more</li>
          <li>is not used on another website</li>
          <li>can be a few words that only you would put together</li>
        </ul>
      </div>
      <Field label="New password" error={problems.password ?? fields.password}>
        <PasswordInput name="new-password" autoComplete="new-password" value={password} onChange={setPassword} />
      </Field>
      <Field label="The same password again" error={problems.again}>
        <PasswordInput name="new-password-again" autoComplete="new-password" value={again} onChange={setAgain} />
      </Field>
      {message && <Notice tone="error">{message}</Notice>}
      <Button type="submit" variant="primary" wide busy={busy}>Save password and log in</Button>
    </form>
  )
}
