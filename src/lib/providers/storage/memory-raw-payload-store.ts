import { randomUUID } from 'node:crypto'
import { createHash } from 'node:crypto'
import type { ProviderName } from '@/types/provider'
import type { RawPayloadEntry } from './types'
import type { RawPayloadStore } from './raw-payload-store'

export class MemoryRawPayloadStore implements RawPayloadStore {
  private entries = new Map<string, RawPayloadEntry>()

  async save(entry: Omit<RawPayloadEntry, 'id' | 'checksum' | 'receivedAt'>): Promise<RawPayloadEntry> {
    const id = randomUUID()
    const checksum = createHash('sha256').update(JSON.stringify(entry.payload)).digest('hex')
    const stored: RawPayloadEntry = {
      ...entry,
      id,
      checksum,
      receivedAt: new Date().toISOString(),
    }
    this.entries.set(id, stored)
    return stored
  }

  async get(id: string): Promise<RawPayloadEntry | null> {
    return this.entries.get(id) ?? null
  }

  async findByProvider(provider: ProviderName, externalId: string): Promise<RawPayloadEntry[]> {
    return [...this.entries.values()].filter(
      (e) => e.provider === provider && e.externalId === externalId,
    )
  }

  async deleteOlderThan(timestamp: string): Promise<number> {
    let count = 0
    for (const [id, entry] of this.entries) {
      if (entry.receivedAt < timestamp) {
        this.entries.delete(id)
        count++
      }
    }
    return count
  }

  clear(): void {
    this.entries.clear()
  }
}
