import type { ReactNode } from 'react'
import { Wordmark } from '@/components/wordmark'

export default function OpenLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[minmax(14rem,2fr)_5fr]">
      <header className="on-ink bg-ink px-6 py-5 text-white md:px-10 md:py-12">
        <Wordmark onInk />
      </header>
      <main className="px-6 pb-16 pt-10 md:px-16 md:pt-[16vh]">
        <div className="max-w-sm">{children}</div>
      </main>
    </div>
  )
}
