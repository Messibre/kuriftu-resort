'use client'
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { PageHeader } from '@/components/ui/page'
import { useOnline } from '@/components/ui/states'
import { getChatTicket } from '@/lib/api/chat'
import { formatDay, formatTimestamp, readableDays } from '@/lib/dates'
import { ChatConnection, strongParts, type ChatMessage } from './chat-connection'

const MAX = 1000
const SESSION_KEY = 'gezana-chat-session'
const STARTERS = [
  'How busy are the next 7 days?',
  'Which prices are approved for this week?',
  'How many people work tomorrow?',
  'What do guests complain about?',
  'Which events are coming?',
]

/** Only the number of the conversation, so a reload can show it again. Logging out clears it. */
const session = {
  read: () => { try { return sessionStorage.getItem(SESSION_KEY) } catch { return null } },
  write: (id: string | null) => {
    try {
      if (id) sessionStorage.setItem(SESSION_KEY, id)
      else sessionStorage.removeItem(SESSION_KEY)
    } catch {
      // Storage is blocked. The chat works, but a reload starts a new conversation.
    }
  },
}

export function AssistantView() {
  const [chat] = useState(() => new ChatConnection({ getTicket: getChatTicket, session }))
  const state = useSyncExternalStore(chat.subscribe, chat.getState, chat.getState)
  const online = useOnline()
  const end = useRef<HTMLDivElement>(null)
  const { status, waiting, messages, draft, error } = state

  useEffect(() => {
    if (!online) return
    chat.start()
    return chat.stop
  }, [chat, online])

  useEffect(() => {
    if (messages.length > 0 || waiting !== null || error !== null) end.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, waiting, error])

  const text = draft.trim()
  const tooLong = text.length > MAX
  const connected = status === 'ready' && online
  const canSend = connected && waiting === null && text !== '' && !tooLong
  const send = () => { if (canSend) chat.ask() }
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    send()
  }
  const isEmpty = messages.length === 0 && waiting === null

  return (
    <div className="flex max-w-3xl flex-col">
      <PageHeader
        title="Assistant"
        intro="Ask about rooms, prices, shifts, guests or events. It only reads your data and cannot change anything. Answers can be wrong, so check important numbers on their page."
        actions={!isEmpty && <Button onClick={chat.startNew}>New conversation</Button>}
      />
      {isEmpty && (
        <div className="mb-6">
          <h2 className="text-section">Questions to start with</h2>
          <ul className="mt-2 border-t border-line">
            {STARTERS.map((question) => (
              <li key={question} className="border-b border-line">
                <button
                  type="button"
                  className="-mx-3 min-h-12 w-[calc(100%+1.5rem)] rounded px-3 py-2 text-left font-semibold text-lake underline decoration-1 underline-offset-4 hover:bg-sand disabled:cursor-not-allowed disabled:text-ink-soft disabled:no-underline"
                  disabled={!connected}
                  onClick={() => chat.ask(question)}
                >
                  {question}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div role="log" aria-label="Conversation" className="space-y-6">
        {messages.map((message, index) => <Message key={`${message.at} ${index}`} message={message} />)}
        {waiting !== null && (
          <>
            <Question text={waiting} />
            <p className="text-ink-soft">Looking at the data. This can take half a minute…</p>
          </>
        )}
      </div>
      <div ref={end} className="scroll-mb-72" />

      <form
        className="sticky bottom-[calc(3.6rem+env(safe-area-inset-bottom))] mt-6 border-t-2 border-ink bg-paper pb-3 pt-3 lg:bottom-0"
        onSubmit={(event) => { event.preventDefault(); send() }}
      >
        {error && (
          <div className="mb-3">
            <Notice tone="error" action={status === 'lost' && <Button size="small" onClick={chat.start}>Connect again</Button>}>
              {error} {draft && status !== 'lost' && 'Your question is still in the box.'}
            </Notice>
          </div>
        )}
        <label htmlFor="question" className="mb-1 block font-semibold">Your question</label>
        <div className="flex items-end gap-3">
          <textarea
            id="question"
            rows={2}
            value={draft}
            readOnly={waiting !== null}
            aria-describedby="question-help"
            aria-invalid={tooLong || undefined}
            className="block max-h-40 min-h-11 w-full min-w-0 rounded border border-edge bg-sheet px-3 py-2 aria-invalid:border-2 aria-invalid:border-bad"
            onChange={(event) => chat.setDraft(event.target.value)}
            onKeyDown={onKey}
          />
          <Button type="submit" variant="primary" disabled={!canSend && waiting === null} busy={waiting !== null} busyText="Asking…">Ask</Button>
        </div>
        <p id="question-help" role="status" className={tooLong ? 'mt-1 text-small font-semibold text-bad' : 'mt-1 text-small text-ink-soft'}>
          {tooLong
            ? `Too long by ${text.length - MAX} characters. The limit is ${MAX}.`
            : !online ? 'You are offline. You can write, and ask when you are back.'
            : status === 'connecting' ? 'Connecting…'
            : status === 'reconnecting' ? 'The connection was lost. Connecting again…'
            : status === 'lost' ? 'Not connected.'
            : 'Enter sends. Shift and Enter makes a new line.'}
        </p>
      </form>
    </div>
  )
}

const Question = ({ text }: { text: string }) => (
  <div className="ml-auto w-fit max-w-[85%] rounded bg-aqua px-4 py-3">
    <span className="sr-only">You asked: </span>
    <p className="whitespace-pre-wrap">{text}</p>
  </div>
)

function Message({ message: { role, content, sources, at } }: { message: ChatMessage }) {
  if (role === 'user') return <Question text={content} />
  return (
    <article aria-label={`Answer, ${formatTimestamp(at)}`} className="max-w-prose">
      <p className="whitespace-pre-wrap">
        {strongParts(readableDays(content)).map((part, index) => (part.strong ? <strong key={index}>{part.text}</strong> : part.text))}
      </p>
      <div className="mt-2 border-t border-line pt-2 text-small text-ink-soft">
        {sources === undefined ? (
          <p>The sources of older answers are not kept. Ask again to see them.</p>
        ) : sources.length === 0 ? (
          <p>No data was used for this answer.</p>
        ) : (
          <p>Data used: {sources.map(({ name, latest }) => `${name} (${latest ? `up to ${formatDay(latest)}` : 'nothing found'})`).join(', ')}</p>
        )}
        <p>Answered {formatTimestamp(at)}. It can be wrong.</p>
      </div>
    </article>
  )
}
