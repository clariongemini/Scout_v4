import { Redis } from '@upstash/redis'
import type { ReplayStore } from './types'
import { InMemoryReplayStore } from './replay-store'
import { UpstashReplayStore } from './replay-store-upstash'

let instance: ReplayStore | null = null

export function createReplayStore(): ReplayStore {
  if (instance) return instance

  const url = process.env.UPSTASH_REDIS_URL
  const token = process.env.UPSTASH_REDIS_TOKEN

  if (url && token) {
    const redis = new Redis({ url, token })
    instance = new UpstashReplayStore(redis)
  } else {
    const mem = new InMemoryReplayStore()
    mem.startCleanup()
    instance = mem
  }

  return instance
}
