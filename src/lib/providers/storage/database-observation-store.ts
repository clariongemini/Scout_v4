import type { ProviderName, CanonicalPlayerField } from '@/types/provider'
import type { ObservationRecord, QuarantineRecord } from './types'
import type { ObservationStore } from './observation-store'
import type { StorageMaintenance } from './storage-maintenance'
import {
  insertReturning,
  selectByColumns,
  deleteByColumn,
  TABLES,
} from './database-gateway'
import type { ProviderObservationRow, QuarantineRecordRow } from './database-gateway'

function rowToObservation(row: ProviderObservationRow): ObservationRecord {
  return {
    id: row.id,
    ingestionRunId: row.ingestion_run_id,
    canonicalPlayerId: row.canonical_player_id,
    provider: row.provider as ProviderName,
    providerPlayerId: row.provider_player_id,
    canonicalField: row.canonical_field,
    value: row.value,
    valueType: row.value_type,
    status: row.status,
    confidence: row.confidence,
    rawPayloadRef: row.raw_payload_ref,
    normalizationVersion: row.normalization_version,
    fetchedAt: row.fetched_at,
    observedAt: row.observed_at ?? undefined,
    metadata: row.metadata as Record<string, unknown> | undefined,
  }
}

function rowToQuarantine(row: QuarantineRecordRow): QuarantineRecord {
  return {
    id: row.id,
    ingestionRunId: row.ingestion_run_id,
    provider: row.provider as ProviderName,
    providerPlayerId: row.provider_player_id,
    reason: row.reason,
    fetchedAt: row.fetched_at,
  }
}

export class DatabaseObservationStore implements ObservationStore, StorageMaintenance {
  async save(observation: ObservationRecord): Promise<string> {
    const row = await insertReturning<ProviderObservationRow>(TABLES.providerObservations.name, {
      ingestion_run_id: observation.ingestionRunId,
      canonical_player_id: observation.canonicalPlayerId,
      provider: observation.provider,
      provider_player_id: observation.providerPlayerId,
      canonical_field: observation.canonicalField,
      value: observation.value,
      value_type: observation.valueType,
      status: observation.status,
      confidence: observation.confidence,
      raw_payload_ref: observation.rawPayloadRef,
      normalization_version: observation.normalizationVersion,
      fetched_at: observation.fetchedAt,
      observed_at: observation.observedAt ?? null,
      metadata: observation.metadata ?? null,
    })
    return row.id
  }

  async saveMany(observations: ObservationRecord[]): Promise<string[]> {
    const ids: string[] = []
    for (const o of observations) {
      ids.push(await this.save(o))
    }
    return ids
  }

  async saveQuarantined(record: QuarantineRecord): Promise<string> {
    const row = await insertReturning<QuarantineRecordRow>(TABLES.quarantineRecords.name, {
      ingestion_run_id: record.ingestionRunId,
      provider: record.provider,
      provider_player_id: record.providerPlayerId,
      reason: record.reason,
      fetched_at: record.fetchedAt,
    })
    return row.id
  }

  async getByRunId(runId: string): Promise<ObservationRecord[]> {
    const rows = await selectByColumns<ProviderObservationRow>(
      TABLES.providerObservations.name,
      { ingestion_run_id: runId },
    )
    return rows.map(rowToObservation)
  }

  async getQuarantinedByRunId(runId: string): Promise<QuarantineRecord[]> {
    const rows = await selectByColumns<QuarantineRecordRow>(
      TABLES.quarantineRecords.name,
      { ingestion_run_id: runId },
    )
    return rows.map(rowToQuarantine)
  }

  async getByPlayerId(canonicalPlayerId: string): Promise<ObservationRecord[]> {
    const rows = await selectByColumns<ProviderObservationRow>(
      TABLES.providerObservations.name,
      { canonical_player_id: canonicalPlayerId },
    )
    return rows.map(rowToObservation)
  }

  async getLatestByField(
    canonicalPlayerId: string,
    canonicalField: CanonicalPlayerField,
    provider: ProviderName,
  ): Promise<ObservationRecord | null> {
    const rows = await selectByColumns<ProviderObservationRow>(
      TABLES.providerObservations.name,
      {
        canonical_player_id: canonicalPlayerId,
        canonical_field: canonicalField,
        provider,
      },
      { column: 'fetched_at', ascending: false },
      1,
    )
    return rows.length > 0 ? rowToObservation(rows[0]) : null
  }

  async deleteObservationRun(runId: string): Promise<number> {
    const obsCount = await deleteByColumn(TABLES.providerObservations.name, 'ingestion_run_id', runId)
    const qCount = await deleteByColumn(TABLES.quarantineRecords.name, 'ingestion_run_id', runId)
    return obsCount + qCount
  }

  async deleteRawPayloadsOlderThan(_timestamp: string): Promise<number> {
    void _timestamp
    return 0
  }
}
