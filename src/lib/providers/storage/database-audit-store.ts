import type { ProviderName } from '@/types/provider'
import type { IngestionAuditStore, IngestionAuditEvent, NewIngestionAuditEvent } from './audit-store'
import { insertReturning, selectByColumns, TABLES } from './database-gateway'
import type { IngestionAuditEventRow } from './database-gateway'

function rowToEvent(row: IngestionAuditEventRow): IngestionAuditEvent {
  return {
    id: row.id,
    runId: row.run_id,
    provider: row.provider as ProviderName,
    providerPlayerId: row.provider_player_id,
    canonicalPlayerId: row.canonical_player_id,
    correlationId: row.correlation_id ?? '',
    eventType: row.event_type as IngestionAuditEvent['eventType'],
    attemptDomain: row.attempt_domain as IngestionAuditEvent['attemptDomain'],
    attemptNumber: row.attempt_number,
    errorCode: row.error_code ?? undefined,
    terminalReason: row.terminal_reason ?? undefined,
    durationMs: row.duration_ms ?? undefined,
    adapterCalled: row.adapter_called ?? undefined,
    rawPayloadStored: row.raw_payload_stored ?? undefined,
    observationsWritten: row.observations_written ?? undefined,
    reusedObservationIds: (row.reused_observation_ids as string[] | null) ?? undefined,
    metadata: (row.metadata as Record<string, unknown> | null) ?? undefined,
    createdAt: row.created_at,
  }
}

export class DatabaseIngestionAuditStore implements IngestionAuditStore {
  async append(event: NewIngestionAuditEvent): Promise<string> {
    const row = await insertReturning<IngestionAuditEventRow>(TABLES.ingestionAuditEvents.name, {
      run_id: event.runId,
      provider: event.provider,
      provider_player_id: event.providerPlayerId,
      canonical_player_id: event.canonicalPlayerId,
      correlation_id: event.correlationId ?? null,
      event_type: event.eventType,
      attempt_domain: event.attemptDomain,
      attempt_number: event.attemptNumber,
      error_code: event.errorCode ?? null,
      terminal_reason: event.terminalReason ?? null,
      duration_ms: event.durationMs ?? null,
      adapter_called: event.adapterCalled ?? null,
      raw_payload_stored: event.rawPayloadStored ?? null,
      observations_written: event.observationsWritten ?? null,
      reused_observation_ids: event.reusedObservationIds ?? null,
      metadata: event.metadata ?? null,
    })
    return row.id
  }

  async getByRunId(runId: string): Promise<IngestionAuditEvent[]> {
    const rows = await selectByColumns<IngestionAuditEventRow>(
      TABLES.ingestionAuditEvents.name,
      { run_id: runId },
      { column: 'created_at', ascending: true },
    )
    return rows.map(rowToEvent)
  }

  async getByProvider(provider: ProviderName): Promise<IngestionAuditEvent[]> {
    const rows = await selectByColumns<IngestionAuditEventRow>(
      TABLES.ingestionAuditEvents.name,
      { provider },
      { column: 'created_at', ascending: false },
    )
    return rows.map(rowToEvent)
  }

  async getByPlayer(canonicalPlayerId: string): Promise<IngestionAuditEvent[]> {
    const rows = await selectByColumns<IngestionAuditEventRow>(
      TABLES.ingestionAuditEvents.name,
      { canonical_player_id: canonicalPlayerId },
      { column: 'created_at', ascending: false },
    )
    return rows.map(rowToEvent)
  }
}
