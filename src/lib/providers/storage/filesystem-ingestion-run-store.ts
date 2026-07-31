import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, renameSync } from 'node:fs'
import { join } from 'node:path'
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

function atomicWrite(filePath: string, data: unknown): void {
  const tmp = filePath + '.tmp'
  writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8')
  renameSync(tmp, filePath)
}

function nextSequence(seqPath: string): number {
  let seq = 0
  if (existsSync(seqPath)) {
    const raw = readFileSync(seqPath, 'utf-8')
    const parsed = Number.parseInt(raw, 10)
    if (!Number.isNaN(parsed)) seq = parsed
  }
  seq += 1
  atomicWrite(seqPath, seq)
  return seq
}

export class FilesystemIngestionRunStore implements IngestionRunStore {
  constructor(private basePath: string) {}

  private runPath(runId: string): string {
    return join(this.basePath, 'ingestion_runs', 'by_id', `${runId}.json`)
  }

  private eventDir(runId: string): string {
    return join(this.basePath, 'ingestion_runs', 'events', runId)
  }

  private providerDir(providerName: ProviderName, providerPlayerId: string): string {
    return join(this.basePath, 'ingestion_runs', 'by_provider', providerName, providerPlayerId)
  }

  async create(run: IngestionRunRecord): Promise<IngestionRunRecord> {
    const byIdDir = join(this.basePath, 'ingestion_runs', 'by_id')
    mkdirSync(byIdDir, { recursive: true })
    atomicWrite(this.runPath(run.runId), run)

    const pDir = this.providerDir(run.providerName as ProviderName, run.providerPlayerId)
    mkdirSync(pDir, { recursive: true })
    atomicWrite(join(pDir, `${run.runId}.json`), run)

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
    const existing = await this.get(runId)
    if (!existing) throw new Error(`IngestionRun ${runId} not found`)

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

    atomicWrite(this.runPath(runId), updated)

    const pDir = this.providerDir(existing.providerName as ProviderName, existing.providerPlayerId)
    atomicWrite(join(pDir, `${runId}.json`), updated)

    const existingEvents = await this.getEvents(runId)
    const attempt = existingEvents.length + 1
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
    const id = randomUUID()
    const stored: IngestionRunEvent = { ...event, id }

    const eDir = this.eventDir(event.runId)
    mkdirSync(eDir, { recursive: true })
    const seq = nextSequence(join(eDir, '.seq'))
    atomicWrite(join(eDir, `${String(seq).padStart(10, '0')}-${id}.json`), stored)

    return stored
  }

  async getEvents(runId: string): Promise<IngestionRunEvent[]> {
    const eDir = this.eventDir(runId)
    if (!existsSync(eDir)) return []
    try {
      return readdirSync(eDir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => JSON.parse(readFileSync(join(eDir, f), 'utf-8')) as IngestionRunEvent)
    } catch {
      return []
    }
  }

  async get(runId: string): Promise<IngestionRunRecord | null> {
    try {
      const raw = readFileSync(this.runPath(runId), 'utf-8')
      return JSON.parse(raw) as IngestionRunRecord
    } catch {
      return null
    }
  }

  async getByProvider(providerName: ProviderName, providerPlayerId: string): Promise<IngestionRunRecord[]> {
    const dir = this.providerDir(providerName, providerPlayerId)
    if (!existsSync(dir)) return []
    try {
      return readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf-8')) as IngestionRunRecord)
    } catch {
      return []
    }
  }

  async getLatestByProvider(providerName: ProviderName, providerPlayerId: string): Promise<IngestionRunRecord | null> {
    const matches = await this.getByProvider(providerName, providerPlayerId)
    if (matches.length === 0) return null
    matches.sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? ''))
    return matches[0]
  }
}
