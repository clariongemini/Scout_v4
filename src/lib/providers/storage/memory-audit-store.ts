import { randomUUID } from 'node:crypto'
import type { ProviderName } from '@/types/provider'
import type { IngestionAuditStore, IngestionAuditEvent, NewIngestionAuditEvent } from './audit-store'

export class MemoryIngestionAuditStore implements IngestionAuditStore {
  private entries: IngestionAuditEvent[] = []

  async append(event: NewIngestionAuditEvent): Promise<string> {
    const id = randomUUID()
    const stored: IngestionAuditEvent = {
      ...event,
      id,
      createdAt: new Date().toISOString(),
    }
    this.entries.push(stored)
    return id
  }

  async getByRunId(runId: string): Promise<IngestionAuditEvent[]> {
    return this.entries.filter((e) => e.runId === runId)
  }

  async getByProvider(provider: ProviderName): Promise<IngestionAuditEvent[]> {
    return this.entries.filter((e) => e.provider === provider)
  }

  async getByPlayer(canonicalPlayerId: string): Promise<IngestionAuditEvent[]> {
    return this.entries.filter((e) => e.canonicalPlayerId === canonicalPlayerId)
  }

  all(): IngestionAuditEvent[] {
    return [...this.entries]
  }

  clear(): void {
    this.entries.length = 0
  }
}
