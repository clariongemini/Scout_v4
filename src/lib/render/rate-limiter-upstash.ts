import { createHash } from 'node:crypto'
import { Redis } from '@upstash/redis'
import type { RateLimitResult, RateLimitStore } from './rate-limiter'

export class UpstashRateLimitStore implements RateLimitStore {
  constructor(private redis: Redis) {}

  async consume(key: string, windowMs: number, maxRequests: number): Promise<RateLimitResult> {
    const windowSec = Math.ceil(windowMs / 1000)
    const redisKey = `render:ratelimit:${this.sanitizeKey(key)}`

    try {
      const raw = await this.redis.eval(
        `
        local key = KEYS[1]
        local max = tonumber(ARGV[1])
        local window = tonumber(ARGV[2])
        local now = tonumber(ARGV[3])
        local bucket = math.floor(now / window)
        local windowKey = key .. ':' .. bucket
        local count = redis.call('INCR', windowKey)
        if count == 1 then
          redis.call('EXPIRE', windowKey, window)
        end
        return {count, max}
        `,
        [redisKey],
        [maxRequests, Math.floor(windowSec), Math.floor(Date.now() / 1000)],
      )
      const result = raw as number[]
      const [count, max] = result
      if (count > max) {
        return { ok: false, retryAfterMs: windowMs }
      }
      return { ok: true }
    } catch {
      return { ok: true }
    }
  }

  private sanitizeKey(key: string): string {
    return createHash('sha256').update(key).digest('hex').slice(0, 16)
  }
}
