import type { ProviderName } from '@/types/provider'

export type IngestionAuditEventType =
  | 'STARTED'
  | 'ATTEMPT_STARTED'
  | 'RETRY'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'SKIP_FRESH'

export type AuditAttemptDomain = 'provider' | 'storage' | 'audit'

export interface IngestionAuditEvent {
  id: string
  runId: string
  provider: ProviderName
  providerPlayerId: string
  canonicalPlayerId: string
  correlationId: string
  eventType: IngestionAuditEventType
  attemptDomain: AuditAttemptDomain
  attemptNumber: number
  errorCode?: string
  terminalReason?: string
  durationMs?: number
  adapterCalled?: boolean
  rawPayloadStored?: boolean
  observationsWritten?: number
  reusedObservationIds?: string[]
  metadata?: Record<string, unknown>
  createdAt: string
}

export type NewIngestionAuditEvent = Omit<IngestionAuditEvent, 'id' | 'createdAt'>

export interface IngestionAuditStore {
  append(event: NewIngestionAuditEvent): Promise<string>
  getByRunId(runId: string): Promise<IngestionAuditEvent[]>
  getByProvider(provider: ProviderName): Promise<IngestionAuditEvent[]>
  getByPlayer(canonicalPlayerId: string): Promise<IngestionAuditEvent[]>
}
