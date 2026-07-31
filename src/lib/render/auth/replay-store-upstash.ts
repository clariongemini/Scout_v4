import { createHash } from 'node:crypto'
import { Redis } from '@upstash/redis'
import type { ReplayStore, ConsumeResult } from './types'

export class UpstashReplayStore implements ReplayStore {
  constructor(private redis: Redis) {}

  async consume(opts: {
    nonce: string
    requestHash: string
    ttlMs: number
  }): Promise<ConsumeResult> {
    const { nonce, requestHash, ttlMs } = opts
    const key = this.key(nonce)
    try {
      const result = await this.redis.set(key, requestHash, {
        nx: true,
        ex: Math.ceil(ttlMs / 1000),
      })
      if (result === null) {
        return { ok: false, error: 'already_used' }
      }
      return { ok: true }
    } catch {
      return { ok: false, error: 'store_unavailable' }
    }
  }

  private key(nonce: string): string {
    const hash = createHash('sha256').update(nonce).digest('hex')
    return `render:nonce:${hash}`
  }
}
