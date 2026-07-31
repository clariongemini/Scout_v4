import type { ProviderError } from '../core/provider-error'

export type RetryDomain = 'provider' | 'storage' | 'audit'

export interface RetryPolicy {
  readonly maxAttempts: number
  readonly baseDelayMs: number
  readonly maxDelayMs: number
  readonly retryableErrorCodes: ReadonlySet<string>
  readonly jitter: boolean
}

/**
 * Provider fetch retry — transient remote errors (network, rate limit,
 * per-request timeout, corrupt/missing snapshot). Does NOT cover storage or
 * audit failures; those must never re-invoke the provider.
 */
export const PROVIDER_FETCH_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 4,
  baseDelayMs: 1000,
  maxDelayMs: 30000,
  retryableErrorCodes: new Set([
    'RATE_LIMITED',
    'TIMEOUT',
    'NETWORK_ERROR',
    'SOFASCORE_SNAPSHOT_MISSING',
    'SOFASCORE_SNAPSHOT_CORRUPT',
  ]),
  jitter: true,
}

/** Storage write retry — local persistence failures only. */
export const STORAGE_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 3,
  baseDelayMs: 100,
  maxDelayMs: 2000,
  retryableErrorCodes: new Set(['STORAGE_ERROR', 'NETWORK_ERROR']),
  jitter: false,
}

/** Audit write retry — audit persistence failures only. */
export const AUDIT_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 3,
  baseDelayMs: 100,
  maxDelayMs: 2000,
  retryableErrorCodes: new Set(['STORAGE_ERROR', 'NETWORK_ERROR', 'AUDIT_WRITE_FAILED']),
  jitter: false,
}

/** Backward-compatible alias for tests and callers of the former single policy. */
export const DEFAULT_RETRY_POLICY: RetryPolicy = PROVIDER_FETCH_RETRY_POLICY

export interface RetryContext {
  nowMs?: number
  random?: () => number
  signal?: AbortSignal
}

export interface RetryDecision {
  shouldRetry: boolean
  delayMs: number
  attempt: number
  reason: string
  retryAfterMs?: number
}

const NEVER_RETRYABLE_CODES = new Set(['INGESTION_CANCELLED', 'INGESTION_TIMEOUT'])

function delayFromRetryAfter(
  error: Pick<ProviderError, 'retryAfterMs' | 'retryAfterDate'>,
  policy: RetryPolicy,
  nowMs: number,
): number | undefined {
  if (error.retryAfterMs !== undefined) {
    return Math.min(Math.max(0, error.retryAfterMs), policy.maxDelayMs)
  }
  if (error.retryAfterDate !== undefined) {
    const dateMs = Date.parse(error.retryAfterDate)
    if (Number.isNaN(dateMs)) return undefined
    return Math.min(Math.max(0, dateMs - nowMs), policy.maxDelayMs)
  }
  return undefined
}

export function evaluateRetry(
  error: ProviderError,
  attempt: number,
  policy: RetryPolicy,
  ctx?: RetryContext,
): RetryDecision {
  if (ctx?.signal?.aborted) {
    return { shouldRetry: false, delayMs: 0, attempt, reason: 'CANCELLED' }
  }

  if (NEVER_RETRYABLE_CODES.has(error.code)) {
    return {
      shouldRetry: false,
      delayMs: 0,
      attempt,
      reason: error.code === 'INGESTION_TIMEOUT' ? 'GLOBAL_TIMEOUT_NOT_RETRYABLE' : 'CANCELLED',
    }
  }

  if (attempt >= policy.maxAttempts) {
    return { shouldRetry: false, delayMs: 0, attempt, reason: 'MAX_ATTEMPTS_EXHAUSTED' }
  }

  if (!error.retryable) {
    return { shouldRetry: false, delayMs: 0, attempt, reason: 'NON_RETRYABLE_ERROR' }
  }

  if (!policy.retryableErrorCodes.has(error.code)) {
    return { shouldRetry: false, delayMs: 0, attempt, reason: 'ERROR_CODE_NOT_RETRYABLE' }
  }

  const nowMs = ctx?.nowMs ?? Date.now()
  let delayMs = Math.min(policy.baseDelayMs * Math.pow(2, attempt - 1), policy.maxDelayMs)

  const retryAfterMs = delayFromRetryAfter(error, policy, nowMs)
  if (retryAfterMs !== undefined) {
    delayMs = retryAfterMs
  }

  if (policy.jitter) {
    const random = ctx?.random ?? Math.random
    const r = random()
    if (!(r >= 0 && r < 1)) {
      throw new Error('random source must return values in [0,1)')
    }
    delayMs = delayMs / 2 + (r * delayMs) / 2
  }

  return {
    shouldRetry: true,
    delayMs: Math.round(delayMs),
    attempt,
    reason: 'RETRYABLE',
    retryAfterMs: retryAfterMs,
  }
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Sleep cancelled'))
      return
    }

    const onAbort = (): void => {
      clearTimeout(timeout)
      signal?.removeEventListener('abort', onAbort)
      reject(new Error('Sleep cancelled'))
    }

    const timeout = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}
