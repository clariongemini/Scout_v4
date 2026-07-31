import { createHash } from 'node:crypto'
import type { ReplayStore, ConsumeResult } from './types'

export const REPLAY_TTL_MS = 300_000

export class InMemoryReplayStore implements ReplayStore {
  private store = new Map<string, number>()

  async consume(opts: {
    nonce: string
    requestHash: string
    ttlMs: number
  }): Promise<ConsumeResult> {
    const { nonce, ttlMs } = opts
    const key = this.key(nonce)
    if (this.store.has(key)) {
      return { ok: false, error: 'already_used' }
    }
    this.store.set(key, Date.now() + ttlMs)
    return { ok: true }
  }

  private key(nonce: string): string {
    const hash = createHash('sha256').update(nonce).digest('hex')
    return `render:nonce:${hash}`
  }

  startCleanup(intervalMs = 60_000): void {
    setInterval(() => {
      const now = Date.now()
      for (const [key, expiry] of this.store) {
        if (now > expiry) this.store.delete(key)
      }
    }, intervalMs).unref()
  }
}
