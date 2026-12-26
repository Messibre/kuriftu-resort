'use client'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Textarea } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'

export type OneTimeLink = { kind: 'invite' | 'password'; name: string; url: string }

/** The only time the link is on screen. It is not kept anywhere in the browser. */
export function LinkDialog({ link, onClose }: { link: OneTimeLink; onClose: () => void }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.url)
      setCopied('yes')
    } catch {
      box.current?.querySelector('textarea')?.select()
      setCopied('no')
    }
  }
  return (
    <Dialog
      open
      closeQuestion={copied === 'yes' ? undefined : 'You did not copy the link yet. You cannot see it again.'}
      onClose={onClose}
      title={link.kind === 'invite' ? `${link.name} is invited. Send this link` : `Send this link to ${link.name}`}
      actions={
        <>
          <Button onClick={onClose}>I have sent it</Button>
          <Button variant="primary" onClick={() => void copy()}>Copy link</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Notice tone="warn" title="You must send it yourself">No email is sent. Copy the link and send it only to {link.name}, for example by phone message.</Notice>
        <div ref={box}>
          <Field label="Link"><Textarea readOnly rows={3} value={link.url} onChange={() => undefined} onFocus={(event) => event.target.select()} /></Field>
          <p role="status" className="mt-1 min-h-6 font-semibold">
            {copied === 'yes' && 'Copied. Now paste it into a message.'}
            {copied === 'no' && 'This browser did not copy it. The link is selected: copy it by hand.'}
          </p>
        </div>
        <ul className="ml-5 list-disc space-y-1.5">
          <li>It works once. Whoever opens it first chooses the password.</li>
          <li>It works for a short time, often only one hour and never more than a day. Send it now.</li>
          <li>You cannot see it again after you close this. You can always make a new password link.</li>
        </ul>
      </div>
    </Dialog>
  )
}
