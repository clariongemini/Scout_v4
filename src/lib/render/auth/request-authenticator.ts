import { createHash } from 'node:crypto'
import { verify } from './signature'
import { buildCanonicalPayloadHash } from './canonical-request'
import type { AuthHeaders, AuthResult, ReplayStore } from './types'
import { REPLAY_TTL_MS } from './replay-store'

export const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000

export interface AuthenticatorConfig {
  hmacSecret: string
  apiKey: string
  replayStore: ReplayStore
}

export async function authenticateRequest(
  headers: AuthHeaders,
  rawBody: string,
  config: AuthenticatorConfig,
): Promise<AuthResult> {
  if (!config.hmacSecret) {
    return { ok: false, error: 'hmac_not_configured', status: 500 }
  }

  const ts = parseInt(headers.timestamp, 10)
  if (isNaN(ts)) {
    return { ok: false, error: 'invalid_timestamp', status: 403 }
  }

  const now = Date.now()
  if (Math.abs(now - ts) > TIMESTAMP_TOLERANCE_MS) {
    return { ok: false, error: 'invalid_timestamp', status: 403 }
  }

  if (!headers.nonce) {
    return { ok: false, error: 'missing_nonce', status: 403 }
  }

  if (!headers.signature) {
    return { ok: false, error: 'missing_signature', status: 403 }
  }

  const canonicalInput = {
    timestamp: headers.timestamp,
    nonce: headers.nonce,
    idempotencyKey: headers.idempotencyKey ?? '',
    rawBody,
  }

  const sigValid = verify(canonicalInput, config.hmacSecret, headers.signature)
  if (!sigValid) {
    return { ok: false, error: 'invalid_signature', status: 403 }
  }

  const requestHash = buildCanonicalPayloadHash(canonicalInput)

  const replayResult = await config.replayStore.consume({
    nonce: headers.nonce,
    requestHash,
    ttlMs: REPLAY_TTL_MS,
  })

  if (!replayResult.ok) {
    if (replayResult.error === 'already_used') {
      return { ok: false, error: 'nonce_already_used', status: 403 }
    }
    return { ok: false, error: 'auth_infrastructure_unavailable', status: 503 }
  }

  return {
    ok: true,
    timestamp: ts,
    nonce: headers.nonce,
    requestHash,
    apiKeyId: createHash('sha256').update(config.apiKey).digest('hex'),
  }
}
