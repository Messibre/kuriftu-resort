'use client'
import { Check } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

type Message = { id: number; text: string }
const Context = createContext<(text: string) => void>(() => undefined)

/**
 * const done = useToast()
 * mutation.mutate(input, { onSuccess: () => done('Price approved for Sat 26 Dec.') })
 * Only call it after the server said yes. Errors belong next to the button, in a Notice.
 */
export const useToast = () => useContext(Context)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null)
  const [held, setHeld] = useState(false)
  const show = useCallback((text: string) => setMessage((last) => ({ id: (last?.id ?? 0) + 1, text })), [])

  useEffect(() => {
    if (!message || held) return
    const timer = setTimeout(() => setMessage(null), 7000)
    return () => clearTimeout(timer)
  }, [message, held])

  return (
    <Context.Provider value={show}>
      {children}
      <div role="status" className="no-print pointer-events-none fixed inset-x-4 bottom-20 z-40 flex justify-center lg:bottom-6">
        {message && (
          // Pointing at the message keeps it open, so there is time to read it.
          <div
            key={message.id}
            className="on-ink pointer-events-auto flex max-w-lg items-center gap-3 rounded bg-ink py-1.5 pl-4 pr-1.5 text-white"
            onPointerEnter={() => setHeld(true)}
            onPointerLeave={() => setHeld(false)}
          >
            <Check aria-hidden className="size-5 shrink-0 text-aqua-text" />
            <span>{message.text}</span>
            <button type="button" className="min-h-11 min-w-11 px-3 font-semibold text-aqua-text underline underline-offset-4" onClick={() => { setMessage(null); setHeld(false) }}>
              Close
            </button>
          </div>
        )}
      </div>
    </Context.Provider>
  )
}
