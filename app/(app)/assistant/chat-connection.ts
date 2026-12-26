import { chatAddress } from '@/lib/api/chat'
import { ApiError, errorMessage } from '@/lib/api/client'
import type { ChatServerMessage, ChatTicket } from '@/lib/api/types'

export type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
  at: string
  /** undefined for older answers: the server keeps the text but not the sources. */
  sources?: { name: string; latest: string | null }[]
}
export type ChatState = {
  status: 'connecting' | 'ready' | 'reconnecting' | 'lost'
  /** The question that waits for an answer. */
  waiting: string | null
  messages: ChatMessage[]
  draft: string
  error: string | null
}
type Socket = Pick<WebSocket, 'send' | 'close' | 'onmessage' | 'onclose'>
type Options = {
  getTicket: (sessionId?: string) => Promise<ChatTicket>
  openSocket?: (address: string) => Socket
  /** Only the number of the conversation is kept, never its text. */
  session: { read: () => string | null; write: (id: string | null) => void }
}

const WRONG_SITE = 4403
const RETRY_AFTER = [1_000, 4_000, 10_000]
const ANSWER_TIMEOUT = 100_000
const START: ChatState = { status: 'connecting', waiting: null, messages: [], draft: '', error: null }

/** One conversation. Every connection asks for a new ticket, because a ticket works once. */
export class ChatConnection {
  private state = START
  private listeners = new Set<() => void>()
  private socket: Socket | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private attempt = 0
  private failures = 0

  constructor(private readonly options: Options) {}

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
  readonly getState = () => this.state
  readonly setDraft = (draft: string) => this.update({ draft })

  readonly start = () => {
    this.failures = 0
    void this.connect('connecting')
  }

  readonly stop = () => {
    this.attempt += 1
    clearTimeout(this.timer)
    this.socket?.close()
    this.socket = null
  }

  readonly startNew = () => {
    this.options.session.write(null)
    this.update({ messages: [], waiting: null, error: null })
    this.start()
  }

  readonly ask = (text = this.state.draft) => {
    const question = text.trim()
    if (!question || this.state.waiting !== null || this.state.status !== 'ready' || !this.socket) return
    this.socket.send(JSON.stringify({ message: question }))
    this.update({ waiting: question, draft: '', error: null })
    this.timer = setTimeout(() => this.dropped('No answer came.'), ANSWER_TIMEOUT)
  }

  private update(changes: Partial<ChatState>) {
    this.state = { ...this.state, ...changes }
    this.listeners.forEach((listener) => listener())
  }

  private async connect(status: 'connecting' | 'reconnecting') {
    this.stop()
    const attempt = this.attempt
    this.update({ status })
    let ticket: ChatTicket
    try {
      ticket = await this.options.getTicket(this.options.session.read() ?? undefined)
    } catch (error) {
      if (attempt !== this.attempt) return
      if (error instanceof ApiError && error.code === 'service_down') this.dropped(errorMessage(error))
      else this.giveUp(errorMessage(error))
      return
    }
    if (attempt !== this.attempt) return
    this.options.session.write(ticket.session_id)
    const socket = (this.options.openSocket ?? ((address) => new WebSocket(address)))(chatAddress(ticket))
    this.socket = socket
    socket.onmessage = ({ data }) => attempt === this.attempt && this.receive(data as string)
    socket.onclose = ({ code }) => {
      if (attempt !== this.attempt) return
      if (code === WRONG_SITE) this.giveUp('The assistant does not accept this website address. Tell the person who set up the website.')
      else this.dropped('The connection was lost.')
    }
  }

  private receive(data: string) {
    let message: ChatServerMessage
    try {
      message = JSON.parse(data) as ChatServerMessage
    } catch {
      return
    }
    const { waiting, messages, draft } = this.state
    if (message.type === 'history') {
      const old = messages.filter(({ role }) => role === 'assistant')
      const history = message.messages.map((item): ChatMessage => ({ ...item, sources: old.find(({ content }) => content === item.content)?.sources }))
      // A question that was on its way when the connection broke may be answered already.
      const answered = waiting !== null && history.findLast(({ role }) => role === 'user')?.content === waiting && history.length > messages.length
      this.failures = 0
      this.update({ status: 'ready', messages: history, waiting: null, draft: waiting !== null && !answered ? waiting : draft, error: null })
      return
    }
    clearTimeout(this.timer)
    if (message.type === 'answer') {
      const { content, sources, at } = message
      this.update({ waiting: null, error: null, messages: [...messages, ...(waiting === null ? [] : [{ role: 'user' as const, content: waiting, at }]), { role: 'assistant', content, sources, at }] })
    } else {
      this.update({ waiting: null, error: message.message, draft: waiting ?? draft })
    }
  }

  /** Tries again a few times, then waits for the person. */
  private dropped(why: string) {
    const wait = RETRY_AFTER[this.failures]
    if (wait === undefined) return this.giveUp(why)
    this.stop()
    this.failures += 1
    this.update({ status: 'reconnecting' })
    this.timer = setTimeout(() => void this.connect('reconnecting'), wait)
  }

  private giveUp(why: string) {
    const { waiting, draft } = this.state
    this.stop()
    this.update({ status: 'lost', error: why, waiting: null, draft: waiting ?? draft })
  }
}

/** Answers are plain text. Only **strong** words are shown as strong. */
export const strongParts = (text: string) => text.split(/\*\*([^*\n]+)\*\*/).map((part, index) => ({ text: part, strong: index % 2 === 1 }))
