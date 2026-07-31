import { randomUUID } from 'node:crypto'
import type { ProviderName, CanonicalPlayerField } from '@/types/provider'
import { ProviderError } from './provider-error'

export type ObservationStatus = 'VALID' | 'INVALID' | 'STALE' | 'UNAVAILABLE'

export type ValueType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'date'
  | 'currency'
  | 'percentage'
  | 'coordinate'
  | 'array'
  | 'object'

export interface ValidationIssue {
  code: string
  message: string
  path?: string
}

export interface ProviderObservation<T> {
  readonly observationId: string
  readonly ingestionRunId: string
  readonly canonicalPlayerId: string
  readonly provider: ProviderName
  readonly providerPlayerId: string
  readonly canonicalField: CanonicalPlayerField
  readonly value: T
  readonly valueType: ValueType
  readonly fetchedAt: string
  readonly observedAt?: string
  readonly confidence: number
  readonly rawPayloadRef: string
  readonly normalizationVersion: string
  readonly status: ObservationStatus
  readonly validationIssues?: readonly ValidationIssue[]
  readonly metadata?: Readonly<Record<string, unknown>>
}

function validateConfidence(confidence: number): void {
  if (typeof confidence !== 'number' || isNaN(confidence) || confidence < 0 || confidence > 1) {
    throw new ProviderError('INTERNAL_ERROR', `confidence must be a number between 0 and 1, got ${confidence}`)
  }
}

function validateTimestamp(ts: string): void {
  if (typeof ts !== 'string' || isNaN(Date.parse(ts))) {
    throw new ProviderError('INTERNAL_ERROR', `timestamp must be a valid ISO-8601 string, got ${ts}`)
  }
}

export function createObservation<T>(opts: {
  ingestionRunId: string
  canonicalPlayerId: string
  provider: ProviderName
  providerPlayerId: string
  canonicalField: CanonicalPlayerField
  value: T
  valueType: ValueType
  fetchedAt: string
  rawPayloadRef: string
  normalizationVersion: string
  observedAt?: string
  confidence?: number
  validationIssues?: ValidationIssue[]
  metadata?: Record<string, unknown>
}): ProviderObservation<T> {
  if (!opts.rawPayloadRef) {
    throw new ProviderError('INTERNAL_ERROR', 'rawPayloadRef is required')
  }
  if (!opts.ingestionRunId) {
    throw new ProviderError('INTERNAL_ERROR', 'ingestionRunId is required')
  }
  if (!opts.canonicalPlayerId) {
    throw new ProviderError('INTERNAL_ERROR', 'canonicalPlayerId is required — use quarantine for unmapped players')
  }

  validateTimestamp(opts.fetchedAt)
  if (opts.observedAt) validateTimestamp(opts.observedAt)

  const confidence = opts.confidence ?? 1.0
  validateConfidence(confidence)

  const status: ObservationStatus =
    opts.validationIssues && opts.validationIssues.length > 0 ? 'INVALID' : 'VALID'

  return Object.freeze({
    observationId: randomUUID(),
    ingestionRunId: opts.ingestionRunId,
    canonicalPlayerId: opts.canonicalPlayerId,
    provider: opts.provider,
    providerPlayerId: opts.providerPlayerId,
    canonicalField: opts.canonicalField,
    value: opts.value,
    valueType: opts.valueType,
    fetchedAt: opts.fetchedAt,
    observedAt: opts.observedAt,
    confidence,
    rawPayloadRef: opts.rawPayloadRef,
    normalizationVersion: opts.normalizationVersion,
    status,
    validationIssues: opts.validationIssues?.length ? Object.freeze([...opts.validationIssues]) : undefined,
    metadata: opts.metadata ? Object.freeze({ ...opts.metadata }) : undefined,
  })
}

export interface UnmappedObservation {
  observationId: string
  ingestionRunId: string
  provider: ProviderName
  providerPlayerId: string
  reason: 'IDENTITY_MAPPING_REQUIRED'
  fetchedAt: string
}

export function createUnmappedObservation(opts: {
  ingestionRunId: string
  provider: ProviderName
  providerPlayerId: string
  fetchedAt: string
}): UnmappedObservation {
  return Object.freeze({
    observationId: randomUUID(),
    ingestionRunId: opts.ingestionRunId,
    provider: opts.provider,
    providerPlayerId: opts.providerPlayerId,
    reason: 'IDENTITY_MAPPING_REQUIRED' as const,
    fetchedAt: opts.fetchedAt,
  })
}
