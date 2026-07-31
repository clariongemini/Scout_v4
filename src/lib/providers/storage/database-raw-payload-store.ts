import { createHash } from 'node:crypto'
import type { ProviderName } from '@/types/provider'
import type { RawPayloadEntry } from './types'
import type { RawPayloadStore } from './raw-payload-store'
import { getClient, insertReturning, selectById, selectByColumns, TABLES } from './database-gateway'
import type { RawProviderPayloadRow } from './database-gateway'

function rowToEntry(row: RawProviderPayloadRow): RawPayloadEntry {
  return {
    id: row.id,
    provider: row.provider as ProviderName,
    externalId: row.external_id,
    externalType: row.external_type,
    payload: row.payload,
    checksum: '',
    sourceUrl: row.source_url ?? undefined,
    receivedAt: row.received_at,
  }
}

export class DatabaseRawPayloadStore implements RawPayloadStore {
  constructor(private enableChecksum = false) {}

  async save(entry: Omit<RawPayloadEntry, 'id' | 'checksum' | 'receivedAt'>): Promise<RawPayloadEntry> {
    const checksum = this.enableChecksum
      ? createHash('sha256').update(JSON.stringify(entry.payload)).digest('hex')
      : ''

    const row = await insertReturning<RawProviderPayloadRow>(TABLES.rawProviderPayloads.name, {
      provider: entry.provider,
      external_id: entry.externalId,
      external_type: entry.externalType,
      payload: entry.payload,
      source_url: entry.sourceUrl ?? null,
      received_at: new Date().toISOString(),
      etl_status: 'pending',
    })

    return { ...rowToEntry(row), checksum }
  }

  async get(id: string): Promise<RawPayloadEntry | null> {
    const row = await selectById<RawProviderPayloadRow>(TABLES.rawProviderPayloads.name, 'id', id)
    if (!row) return null
    return rowToEntry(row)
  }

  async findByProvider(provider: ProviderName, externalId: string): Promise<RawPayloadEntry[]> {
    const rows = await selectByColumns<RawProviderPayloadRow>(TABLES.rawProviderPayloads.name, {
      provider,
      external_id: externalId,
    }, { column: 'received_at', ascending: false })
    return rows.map(rowToEntry)
  }

  async deleteOlderThan(timestamp: string): Promise<number> {
    const supabase = await getClient()
    const { error } = await supabase
      .from(TABLES.rawProviderPayloads.name)
      .delete()
      .lt('received_at', timestamp)
    if (error) return 0
    return 1
  }
}
