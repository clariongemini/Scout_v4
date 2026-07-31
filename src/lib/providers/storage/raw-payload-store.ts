import type { ProviderName } from '@/types/provider'
import type { RawPayloadEntry } from './types'

export interface RawPayloadStore {
  save(entry: Omit<RawPayloadEntry, 'id' | 'checksum' | 'receivedAt'>): Promise<RawPayloadEntry>
  get(id: string): Promise<RawPayloadEntry | null>
  findByProvider(provider: ProviderName, externalId: string): Promise<RawPayloadEntry[]>
  deleteOlderThan(timestamp: string): Promise<number>
}
