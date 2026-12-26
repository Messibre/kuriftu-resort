import { cx } from '@/lib/cx'

/** Plain text until there is a real logo file. See docs/DESIGN.md. */
export function Wordmark({ onInk = false }: { onInk?: boolean }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 text-section leading-none">
      <span className="font-bold">Gezana</span>
      <span className={cx('font-normal', onInk ? 'text-aqua-text' : 'text-lake')}>Solution</span>
    </span>
  )
}
