import 'server-only'

/** Counts tries in memory. Each server copy counts on its own; the login service has its own limits as well. */
export class Limiter {
  private tries = new Map<string, number[]>()
  constructor(private max: number, private windowMs: number, private maxKeys = 10_000) {}

  /** Counts one try. Returns false when there were already too many. */
  allow(key: string, now = Date.now()): boolean {
    const recent = (this.tries.get(key) ?? []).filter((at) => at > now - this.windowMs)
    if (recent.length >= this.max) return false
    recent.push(now)
    this.tries.delete(key)
    if (this.tries.size >= this.maxKeys) {
      const oldest = this.tries.keys().next().value
      if (oldest !== undefined) this.tries.delete(oldest)
    }
    this.tries.set(key, recent)
    return true
  }

  clear(key: string) {
    this.tries.delete(key)
  }
}

const QUARTER_HOUR = 15 * 60 * 1000
export const loginByPerson = new Limiter(6, QUARTER_HOUR)
export const loginByAddress = new Limiter(60, QUARTER_HOUR)
export const linkByAddress = new Limiter(20, QUARTER_HOUR)
export const resetByPerson = new Limiter(3, QUARTER_HOUR)

/** The hosting service (Vercel) writes this header itself, so a visitor cannot choose it there. */
export function clientAddress(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip') || 'unknown'
}
