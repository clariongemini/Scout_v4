import { randomUUID } from 'node:crypto'
import type { ProviderName, CanonicalPlayerField } from '@/types/provider'
import type { ObservationRecord, QuarantineRecord } from './types'
import type { ObservationStore } from './observation-store'
import type { StorageMaintenance } from './storage-maintenance'

export class MemoryObservationStore implements ObservationStore, StorageMaintenance {
  private observations = new Map<string, ObservationRecord>()
  private quarantined = new Map<string, QuarantineRecord>()

  async save(observation: ObservationRecord): Promise<string> {
    const id = observation.id || randomUUID()
    this.observations.set(id, { ...observation, id })
    return id
  }

  async saveMany(observations: ObservationRecord[]): Promise<string[]> {
    return Promise.all(observations.map((o) => this.save(o)))
  }

  async saveQuarantined(record: QuarantineRecord): Promise<string> {
    const id = record.id || randomUUID()
    this.quarantined.set(id, { ...record, id })
    return id
  }

  async getByRunId(runId: string): Promise<ObservationRecord[]> {
    return [...this.observations.values()].filter((o) => o.ingestionRunId === runId)
  }

  async getQuarantinedByRunId(runId: string): Promise<QuarantineRecord[]> {
    return [...this.quarantined.values()].filter((q) => q.ingestionRunId === runId)
  }

  async getByPlayerId(canonicalPlayerId: string): Promise<ObservationRecord[]> {
    return [...this.observations.values()].filter((o) => o.canonicalPlayerId === canonicalPlayerId)
  }

  async getLatestByField(
    canonicalPlayerId: string,
    canonicalField: CanonicalPlayerField,
    provider: ProviderName,
  ): Promise<ObservationRecord | null> {
    const matches = [...this.observations.values()].filter(
      (o) => o.canonicalPlayerId === canonicalPlayerId
        && o.canonicalField === canonicalField
        && o.provider === provider,
    )
    if (matches.length === 0) return null
    matches.sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt))
    return matches[0]
  }

  async deleteObservationRun(runId: string): Promise<number> {
    let count = 0
    for (const [id, obs] of this.observations) {
      if (obs.ingestionRunId === runId) {
        this.observations.delete(id)
        count++
      }
    }
    for (const [id, q] of this.quarantined) {
      if (q.ingestionRunId === runId) {
        this.quarantined.delete(id)
        count++
      }
    }
    return count
  }

  async deleteRawPayloadsOlderThan(_timestamp: string): Promise<number> {
    void _timestamp
    return 0
  }

  clear(): void {
    this.observations.clear()
    this.quarantined.clear()
  }
}

export const globalMemoryObservationStore = new MemoryObservationStore()
