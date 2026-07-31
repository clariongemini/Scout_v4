import type { ProviderName } from '@/types/provider'
import type { IngestionRunRecord } from '../core/ingestion-result'

export interface IngestionRunEvent {
  id: string
  runId: string
  previousStatus?: string
  nextStatus: string
  timestamp: string
  reason?: string
  attempt: number
  errorCode?: string
  correlationId?: string
}

export interface IngestionRunStore {
  create(run: IngestionRunRecord): Promise<IngestionRunRecord>
  transition(runId: string, to: IngestionRunRecord['status'], error?: string): Promise<IngestionRunRecord>
  appendEvent(event: Omit<IngestionRunEvent, 'id'>): Promise<IngestionRunEvent>
  getEvents(runId: string): Promise<IngestionRunEvent[]>
  get(runId: string): Promise<IngestionRunRecord | null>
  getByProvider(providerName: ProviderName, providerPlayerId: string): Promise<IngestionRunRecord[]>
  getLatestByProvider(providerName: ProviderName, providerPlayerId: string): Promise<IngestionRunRecord | null>
}
