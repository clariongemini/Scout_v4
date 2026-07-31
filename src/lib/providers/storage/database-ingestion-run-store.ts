import type { ProviderName } from '@/types/provider'
import type { IngestionRunRecord } from '../core/ingestion-result'
import type { IngestionRunStore, IngestionRunEvent } from './ingestion-run-store'
import {
  insertReturning,
  selectById,
  selectByColumns,
  updateById,
  TABLES,
} from './database-gateway'
import type { IngestionRunRow, IngestionRunEventRow } from './database-gateway'

const VALID_TRANSITIONS: Record<string, string[]> = {
  STARTED: ['RAW_STORED', 'FAILED', 'COMPLETED'],
  RAW_STORED: ['NORMALIZED', 'FAILED'],
  NORMALIZED: ['COMPLETED', 'PARTIAL', 'FAILED'],
  COMPLETED: [],
  PARTIAL: [],
  FAILED: [],
}

function rowToRun(row: IngestionRunRow): IngestionRunRecord {
  return {
    runId: row.run_id,
    providerName: row.provider_name as ProviderName,
    providerPlayerId: row.provider_player_id,
    status: row.status as IngestionRunRecord['status'],
    startedAt: row.started_at,
    completedAt: row.completed_at ?? undefined,
    error: row.error ?? undefined,
  }
}

function rowToEvent(row: IngestionRunEventRow): IngestionRunEvent {
  return {
    id: row.id,
    runId: row.run_id,
    previousStatus: row.previous_status ?? undefined,
    nextStatus: row.next_status,
    timestamp: row.timestamp,
    reason: row.reason ?? undefined,
    attempt: row.attempt,
    errorCode: row.error_code ?? undefined,
    correlationId: row.correlation_id ?? undefined,
  }
}

export class DatabaseIngestionRunStore implements IngestionRunStore {
  async create(run: IngestionRunRecord): Promise<IngestionRunRecord> {
    const row = await insertReturning<IngestionRunRow>(TABLES.ingestionRuns.name, {
      run_id: run.runId,
      provider_name: run.providerName,
      provider_player_id: run.providerPlayerId,
      status: run.status,
      started_at: run.startedAt,
      completed_at: run.completedAt ?? null,
      error: run.error ?? null,
    })
    return rowToRun(row)
  }

  async transition(runId: string, to: IngestionRunRecord['status'], error?: string): Promise<IngestionRunRecord> {
    const existing = await this.get(runId)
    if (!existing) throw new Error(`IngestionRun ${runId} not found`)

    const allowed = VALID_TRANSITIONS[existing.status]
    if (!allowed || !allowed.includes(to)) {
      throw new Error(`Invalid transition: ${existing.status} → ${to}`)
    }

    const completedAt = to === 'COMPLETED' || to === 'PARTIAL' || to === 'FAILED' ? new Date().toISOString() : null

    const updated = await updateById<IngestionRunRow>(TABLES.ingestionRuns.name, 'run_id', runId, {
      status: to,
      completed_at: completedAt,
      error: error ?? existing.error ?? null,
    })

    return rowToRun(updated)
  }

  async appendEvent(event: Omit<IngestionRunEvent, 'id'>): Promise<IngestionRunEvent> {
    const row = await insertReturning<IngestionRunEventRow>(TABLES.ingestionRunEvents.name, {
      run_id: event.runId,
      previous_status: event.previousStatus ?? null,
      next_status: event.nextStatus,
      timestamp: event.timestamp,
      reason: event.reason ?? null,
      attempt: event.attempt,
      error_code: event.errorCode ?? null,
      correlation_id: event.correlationId ?? null,
    })
    return rowToEvent(row)
  }

  async getEvents(runId: string): Promise<IngestionRunEvent[]> {
    const rows = await selectByColumns<IngestionRunEventRow>(
      TABLES.ingestionRunEvents.name,
      { run_id: runId },
      { column: 'timestamp', ascending: true },
    )
    return rows.map(rowToEvent)
  }

  async get(runId: string): Promise<IngestionRunRecord | null> {
    const row = await selectById<IngestionRunRow>(TABLES.ingestionRuns.name, 'run_id', runId)
    if (!row) return null
    return rowToRun(row)
  }

  async getByProvider(providerName: ProviderName, providerPlayerId: string): Promise<IngestionRunRecord[]> {
    const rows = await selectByColumns<IngestionRunRow>(TABLES.ingestionRuns.name, {
      provider_name: providerName,
      provider_player_id: providerPlayerId,
    }, { column: 'started_at', ascending: false })
    return rows.map(rowToRun)
  }

  async getLatestByProvider(providerName: ProviderName, providerPlayerId: string): Promise<IngestionRunRecord | null> {
    const rows = await selectByColumns<IngestionRunRow>(TABLES.ingestionRuns.name, {
      provider_name: providerName,
      provider_player_id: providerPlayerId,
    }, { column: 'started_at', ascending: false }, 1)
    return rows.length > 0 ? rowToRun(rows[0]) : null
  }
}
