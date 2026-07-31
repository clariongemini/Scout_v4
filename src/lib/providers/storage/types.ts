import type { ProviderName } from '@/types/provider'
import type { IngestionRunStatus } from '../core/ingestion-result'

export type StorageMode = 'memory' | 'filesystem' | 'database'

export interface StorageConfig {
  mode: StorageMode
  filesystem?: {
    basePath: string
  }
  database?: {
    enableFallback: false
  }
}

export interface RawPayloadEntry {
  id: string
  provider: ProviderName
  externalId: string
  externalType: string
  payload: unknown
  checksum: string
  sourceUrl?: string
  receivedAt: string
}

export interface ObservationRecord {
  id: string
  ingestionRunId: string
  canonicalPlayerId: string
  provider: ProviderName
  providerPlayerId: string
  canonicalField: string
  value: unknown
  valueType: string
  status: string
  confidence: number
  rawPayloadRef: string
  normalizationVersion: string
  fetchedAt: string
  observedAt?: string
  metadata?: Record<string, unknown>
}

export interface QuarantineRecord {
  id: string
  ingestionRunId: string
  provider: ProviderName
  providerPlayerId: string
  reason: string
  fetchedAt: string
}

export interface IngestionRunCreate {
  runId: string
  providerName: ProviderName
  providerPlayerId: string
  status: IngestionRunStatus
  startedAt: string
}
