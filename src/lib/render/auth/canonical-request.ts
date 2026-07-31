import { createHash } from 'node:crypto'
import { CANONICAL_VERSION } from './types'

export const CANONICAL_PATH = '/api/render'
export const HTTP_METHOD = 'POST'

export interface CanonicalInput {
  timestamp: string
  nonce: string
  idempotencyKey: string
  rawBody: string
}

export function buildCanonicalPayload(input: CanonicalInput): string {
  const bodyHash = createHash('sha256').update(input.rawBody).digest('hex')
  return [
    CANONICAL_VERSION,
    HTTP_METHOD,
    CANONICAL_PATH,
    input.timestamp,
    input.nonce,
    input.idempotencyKey,
    bodyHash,
  ].join('\n')
}

export function buildCanonicalPayloadHash(input: CanonicalInput): string {
  return createHash('sha256').update(buildCanonicalPayload(input)).digest('hex')
}

export interface CanonicalTestVector {
  input: CanonicalInput
  expectedPayload: string
}
