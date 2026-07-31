import type { ProviderName } from '@/types/provider'
import type {
  IngestionAuditStore,
  IngestionAuditEvent,
  NewIngestionAuditEvent,
} from '../storage/audit-store'

export type AuditFailureSink = (
  event: NewIngestionAuditEvent,
  error: unknown,
) => void | Promise<void>

export class IngestionAuditLogger {
  constructor(private readonly store: IngestionAuditStore) {}

  async log(event: NewIngestionAuditEvent): Promise<string> {
    return this.store.append(event)
  }

  async getEntriesForRun(runId: string): Promise<IngestionAuditEvent[]> {
    return this.store.getByRunId(runId)
  }

  async getEntriesForProvider(provider: ProviderName): Promise<IngestionAuditEvent[]> {
    return this.store.getByProvider(provider)
  }

  async getEntriesForPlayer(canonicalPlayerId: string): Promise<IngestionAuditEvent[]> {
    return this.store.getByPlayer(canonicalPlayerId)
  }
}
