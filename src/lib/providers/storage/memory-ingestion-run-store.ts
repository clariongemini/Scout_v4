import { randomUUID } from 'node:crypto'
import type { ProviderName } from '@/types/provider'
import type { IngestionRunRecord } from '../core/ingestion-result'
import type { IngestionRunStore, IngestionRunEvent } from './ingestion-run-store'

const VALID_TRANSITIONS: Record<string, string[]> = {
  STARTED: ['RAW_STORED', 'FAILED', 'COMPLETED'],
  RAW_STORED: ['NORMALIZED', 'FAILED'],
  NORMALIZED: ['COMPLETED', 'PARTIAL', 'FAILED'],
  COMPLETED: [],
  PARTIAL: [],
  FAILED: [],
}

export class MemoryIngestionRunStore implements IngestionRunStore {
  private runs = new Map<string, IngestionRunRecord>()
  private events: IngestionRunEvent[] = []

  async create(run: IngestionRunRecord): Promise<IngestionRunRecord> {
    this.runs.set(run.runId, { ...run })

    await this.appendEvent({
      runId: run.runId,
      previousStatus: undefined,
      nextStatus: run.status,
      timestamp: run.startedAt,
      reason: undefined,
      attempt: 1,
      errorCode: undefined,
      correlationId: undefined,
    })

    return run
  }

  async transition(runId: string, to: IngestionRunRecord['status'], error?: string): Promise<IngestionRunRecord> {
    const existing = this.runs.get(runId)
    if (!existing) {
      throw new Error(`IngestionRun ${runId} not found`)
    }

    const allowed = VALID_TRANSITIONS[existing.status]
    if (!allowed || !allowed.includes(to)) {
      throw new Error(`Invalid transition: ${existing.status} → ${to}`)
    }

    const updated: IngestionRunRecord = {
      ...existing,
      status: to,
      completedAt: to === 'COMPLETED' || to === 'PARTIAL' || to === 'FAILED' ? new Date().toISOString() : existing.completedAt,
      error: error ?? existing.error,
    }
    this.runs.set(runId, updated)

    const attempt = this.events.filter((e) => e.runId === runId).length + 1
    await this.appendEvent({
      runId,
      previousStatus: existing.status,
      nextStatus: to,
      timestamp: new Date().toISOString(),
      reason: error,
      attempt,
      errorCode: error ? to : undefined,
      correlationId: undefined,
    })

    return updated
  }

  async appendEvent(event: Omit<IngestionRunEvent, 'id'>): Promise<IngestionRunEvent> {
    const stored: IngestionRunEvent = {
      ...event,
      id: randomUUID(),
    }
    this.events.push(stored)
    return stored
  }

  async getEvents(runId: string): Promise<IngestionRunEvent[]> {
    return this.events.filter((e) => e.runId === runId)
  }

  async get(runId: string): Promise<IngestionRunRecord | null> {
    return this.runs.get(runId) ?? null
  }

  async getByProvider(providerName: ProviderName, providerPlayerId: string): Promise<IngestionRunRecord[]> {
    return [...this.runs.values()].filter(
      (r) => r.providerName === providerName && r.providerPlayerId === providerPlayerId,
    )
  }

  async getLatestByProvider(providerName: ProviderName, providerPlayerId: string): Promise<IngestionRunRecord | null> {
    const matches = await this.getByProvider(providerName, providerPlayerId)
    if (matches.length === 0) return null
    matches.sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? ''))
    return matches[0]
  }

  clear(): void {
    this.runs.clear()
    this.events = []
  }
}
