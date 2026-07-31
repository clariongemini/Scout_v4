import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import type { ProviderName } from '@/types/provider'
import type { IngestionAuditStore, IngestionAuditEvent, NewIngestionAuditEvent } from './audit-store'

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

export class FilesystemIngestionAuditStore implements IngestionAuditStore {
  constructor(private basePath: string) {}

  private runDir(runId: string): string {
    return join(this.basePath, 'audit', runId)
  }

  private allDir(): string {
    return join(this.basePath, 'audit', '_all')
  }

  async append(event: NewIngestionAuditEvent): Promise<string> {
    const id = randomUUID()
    const stored: IngestionAuditEvent = {
      ...event,
      id,
      createdAt: new Date().toISOString(),
    }

    const runDir = this.runDir(event.runId)
    mkdirSync(runDir, { recursive: true })
    const runSeq = nextSequence(join(runDir, '.seq'))
    atomicWrite(join(runDir, `${String(runSeq).padStart(10, '0')}-${id}.json`), stored)

    const allDir = this.allDir()
    mkdirSync(allDir, { recursive: true })
    const allSeq = nextSequence(join(allDir, '.seq'))
    atomicWrite(join(allDir, `${String(allSeq).padStart(10, '0')}-${id}.json`), stored)

    return id
  }

  private readDir(dir: string): IngestionAuditEvent[] {
    if (!existsSync(dir)) return []
    try {
      return readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf-8')) as IngestionAuditEvent)
    } catch {
      return []
    }
  }

  async getByRunId(runId: string): Promise<IngestionAuditEvent[]> {
    return this.readDir(this.runDir(runId))
  }

  async getByProvider(provider: ProviderName): Promise<IngestionAuditEvent[]> {
    return this.readDir(this.allDir()).filter((e) => e.provider === provider)
  }

  async getByPlayer(canonicalPlayerId: string): Promise<IngestionAuditEvent[]> {
    return this.readDir(this.allDir()).filter((e) => e.canonicalPlayerId === canonicalPlayerId)
  }
}
