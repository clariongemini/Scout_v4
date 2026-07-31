import type { ProviderObservation, UnmappedObservation } from './observation'

export type IngestionRunStatus = 'STARTED' | 'RAW_STORED' | 'NORMALIZED' | 'COMPLETED' | 'PARTIAL' | 'FAILED'

export interface IngestionRunRecord {
  runId: string
  providerName: string
  providerPlayerId: string
  status: IngestionRunStatus
  startedAt: string
  completedAt?: string
  error?: string
}

export interface ProviderIngestionResult {
  runId: string
  observations: ProviderObservation<unknown>[]
  quarantined: UnmappedObservation[]
  status: 'COMPLETED' | 'PARTIAL' | 'FAILED'
  startedAt: string
  completedAt: string
  error?: string
  unsupportedCapabilities?: string[]
}
