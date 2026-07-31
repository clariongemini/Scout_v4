import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, unlinkSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import type { ProviderName, CanonicalPlayerField } from '@/types/provider'
import type { ObservationRecord, QuarantineRecord } from './types'
import type { ObservationStore } from './observation-store'
import type { StorageMaintenance } from './storage-maintenance'

function atomicWrite(filePath: string, data: unknown): void {
  const tmp = filePath + '.tmp'
  writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8')
  renameSync(tmp, filePath)
}

export class FilesystemObservationStore implements ObservationStore, StorageMaintenance {
  constructor(private basePath: string) {}

  private observationPath(id: string): string {
    return join(this.basePath, 'observations', 'by_id', `${id}.json`)
  }

  private quarantinePath(id: string): string {
    return join(this.basePath, 'quarantine', 'by_id', `${id}.json`)
  }

  private runDir(runId: string): string {
    return join(this.basePath, 'observations', 'by_run', runId)
  }

  private quarantineRunDir(runId: string): string {
    return join(this.basePath, 'quarantine', 'by_run', runId)
  }

  async save(observation: ObservationRecord): Promise<string> {
    const id = observation.id || randomUUID()
    const stored = { ...observation, id }

    const obsDir = join(this.basePath, 'observations', 'by_id')
    mkdirSync(obsDir, { recursive: true })
    atomicWrite(this.observationPath(id), stored)

    const runDir = this.runDir(observation.ingestionRunId)
    mkdirSync(runDir, { recursive: true })
    atomicWrite(join(runDir, `${id}.json`), stored)

    return id
  }

  async saveMany(observations: ObservationRecord[]): Promise<string[]> {
    return Promise.all(observations.map((o) => this.save(o)))
  }

  async saveQuarantined(record: QuarantineRecord): Promise<string> {
    const id = record.id || randomUUID()
    const stored = { ...record, id }

    const quarantineDir = join(this.basePath, 'quarantine', 'by_id')
    mkdirSync(quarantineDir, { recursive: true })
    atomicWrite(this.quarantinePath(id), stored)

    const runDir = this.quarantineRunDir(record.ingestionRunId)
    mkdirSync(runDir, { recursive: true })
    atomicWrite(join(runDir, `${id}.json`), stored)

    return id
  }

  async getByRunId(runId: string): Promise<ObservationRecord[]> {
    const dir = this.runDir(runId)
    if (!existsSync(dir)) return []
    try {
      return readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf-8')) as ObservationRecord)
    } catch {
      return []
    }
  }

  async getQuarantinedByRunId(runId: string): Promise<QuarantineRecord[]> {
    const dir = this.quarantineRunDir(runId)
    if (!existsSync(dir)) return []
    try {
      return readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf-8')) as QuarantineRecord)
    } catch {
      return []
    }
  }

  async getByPlayerId(canonicalPlayerId: string): Promise<ObservationRecord[]> {
    const byIdDir = join(this.basePath, 'observations', 'by_id')
    if (!existsSync(byIdDir)) return []
    try {
      return readdirSync(byIdDir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => JSON.parse(readFileSync(join(byIdDir, f), 'utf-8')) as ObservationRecord)
        .filter((o) => o.canonicalPlayerId === canonicalPlayerId)
    } catch {
      return []
    }
  }

  async getLatestByField(
    canonicalPlayerId: string,
    canonicalField: CanonicalPlayerField,
    provider: ProviderName,
  ): Promise<ObservationRecord | null> {
    const byIdDir = join(this.basePath, 'observations', 'by_id')
    if (!existsSync(byIdDir)) return null
    try {
      const matches: ObservationRecord[] = readdirSync(byIdDir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => JSON.parse(readFileSync(join(byIdDir, f), 'utf-8')) as ObservationRecord)
        .filter(
          (o) => o.canonicalPlayerId === canonicalPlayerId
            && o.canonicalField === canonicalField
            && o.provider === provider,
        )
      if (matches.length === 0) return null
      matches.sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt))
      return matches[0]
    } catch {
      return null
    }
  }

  async deleteObservationRun(runId: string): Promise<number> {
    let count = 0

    const obsDir = this.runDir(runId)
    if (existsSync(obsDir)) {
      const files = readdirSync(obsDir).filter((f) => f.endsWith('.json'))
      for (const f of files) {
        const filePath = join(obsDir, f)
        try {
          const obs = JSON.parse(readFileSync(filePath, 'utf-8')) as ObservationRecord
          unlinkSync(filePath)
          try { unlinkSync(this.observationPath(obs.id)) } catch { /* ok */ }
          count++
        } catch { /* skip */ }
      }
    }

    const qDir = this.quarantineRunDir(runId)
    if (existsSync(qDir)) {
      const files = readdirSync(qDir).filter((f) => f.endsWith('.json'))
      for (const f of files) {
        const filePath = join(qDir, f)
        try {
          const q = JSON.parse(readFileSync(filePath, 'utf-8')) as QuarantineRecord
          unlinkSync(filePath)
          try { unlinkSync(this.quarantinePath(q.id)) } catch { /* ok */ }
          count++
        } catch { /* skip */ }
      }
    }

    return count
  }

  async deleteRawPayloadsOlderThan(_timestamp: string): Promise<number> {
    void _timestamp
    return 0
  }
}
