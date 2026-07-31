export const CANONICAL_VERSION = 'v1' as const

export interface AuthHeaders {
  timestamp: string
  nonce: string
  signature: string
  apiKey: string
  idempotencyKey?: string
}

export type AuthResult = {
  ok: true
  timestamp: number
  nonce: string
  requestHash: string
  apiKeyId: string
} | {
  ok: false
  error: string
  status: number
}

export interface ReplayStore {
  consume(opts: { nonce: string; requestHash: string; ttlMs: number }): Promise<ConsumeResult>
}

export type ConsumeResult = {
  ok: true
} | {
  ok: false
  error: 'already_used' | 'store_unavailable'
}
