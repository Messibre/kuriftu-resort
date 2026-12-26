import type { ReactNode } from 'react'

type PageHeaderProps = {
  title: string
  /** One short sentence, only when the title is not clear alone. */
  intro?: ReactNode
  actions?: ReactNode
}
export function PageHeader({ title, intro, actions }: PageHeaderProps) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 md:mb-8">
      <div className="min-w-0 max-w-prose">
        <h1 className="text-title">{title}</h1>
        {intro && <p className="mt-1.5 text-ink-soft">{intro}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-3">{actions}</div>}
    </header>
  )
}

type SectionProps = { title: string; note?: ReactNode; actions?: ReactNode; children: ReactNode; id?: string }
/** A part of a page: a line, a heading and space. Not a card. Side by side: put two in <Columns>. */
export function Section({ title, note, actions, children, id }: SectionProps) {
  return (
    <section id={id} className="mt-10 scroll-mt-20 border-t-2 border-ink pt-4 first:mt-0 in-[.columns]:mt-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="text-section">{title}</h2>
          {note && <p className="text-small text-ink-soft">{note}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap gap-3">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

/** Two sections next to each other on a wide screen, below each other on a small one. */
export function Columns({ children }: { children: ReactNode }) {
  return <div className="columns mt-10 grid gap-x-12 gap-y-10 *:min-w-0 lg:grid-cols-2">{children}</div>
}

/** One important number with its name, and below it the source or a note. */
export function Figure({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div>
      <p className="text-small text-ink-soft">{label}</p>
      <p className="figures text-figure font-semibold">{value}</p>
      {children && <div className="mt-1 text-small text-ink-soft">{children}</div>}
    </div>
  )
}
