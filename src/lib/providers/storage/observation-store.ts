import type { ProviderName, CanonicalPlayerField } from '@/types/provider'
import type { ObservationRecord, QuarantineRecord } from './types'

export interface ObservationStore {
  save(observation: ObservationRecord): Promise<string>
  saveMany(observations: ObservationRecord[]): Promise<string[]>
  saveQuarantined(record: QuarantineRecord): Promise<string>
  getByRunId(runId: string): Promise<ObservationRecord[]>
  getQuarantinedByRunId(runId: string): Promise<QuarantineRecord[]>
  getByPlayerId(canonicalPlayerId: string): Promise<ObservationRecord[]>
  getLatestByField(canonicalPlayerId: string, canonicalField: CanonicalPlayerField, provider: ProviderName): Promise<ObservationRecord | null>
}
