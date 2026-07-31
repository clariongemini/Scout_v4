export type RateLimitResult = {
  ok: true
} | {
  ok: false
  retryAfterMs: number
}

export interface RateLimitStore {
  consume(key: string, windowMs: number, maxRequests: number): Promise<RateLimitResult>
}

export class InMemoryRateLimitStore implements RateLimitStore {
  private store = new Map<string, { count: number; resetAt: number }>()

  async consume(key: string, windowMs: number, maxRequests: number): Promise<RateLimitResult> {
    const now = Date.now()
    const entry = this.store.get(key)
    if (!entry || now > entry.resetAt) {
      this.store.set(key, { count: 1, resetAt: now + windowMs })
      return { ok: true }
    }
    if (entry.count >= maxRequests) {
      return { ok: false, retryAfterMs: entry.resetAt - now }
    }
    entry.count++
    return { ok: true }
  }
}
