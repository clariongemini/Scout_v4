import type { ProviderName } from '@/types/provider'
import type { PlayerMapping, MatchStrategy } from './player-mapping'
import type { PlayerMappingStore } from './mapping-store'
import { insertReturning, selectByColumns, TABLES } from '../storage/database-gateway'
import type { ProviderPlayerMappingRow } from '../storage/database-gateway'

function rowToMapping(row: ProviderPlayerMappingRow): PlayerMapping {
  return {
    id: row.id,
    playerId: row.player_id,
    provider: row.provider as ProviderName,
    externalId: row.external_id,
    externalUrl: row.external_url ?? undefined,
    lastSyncedAt: row.last_synced_at,
    confidence: row.confidence ?? 1.0,
    matchStrategy: (row.match_strategy as MatchStrategy) ?? 'manual',
  }
}

export class DatabasePlayerMappingStore implements PlayerMappingStore {
  async getByProviderExternal(provider: ProviderName, externalId: string): Promise<PlayerMapping | null> {
    const rows = await selectByColumns<ProviderPlayerMappingRow>(
      TABLES.providerPlayerMappings.name,
      { provider, external_id: externalId },
      undefined,
      1,
    )
    return rows.length > 0 ? rowToMapping(rows[0]) : null
  }

  async getByPlayerId(playerId: string): Promise<PlayerMapping[]> {
    const rows = await selectByColumns<ProviderPlayerMappingRow>(
      TABLES.providerPlayerMappings.name,
      { player_id: playerId },
    )
    return rows.map(rowToMapping)
  }

  async getAll(): Promise<PlayerMapping[]> {
    const rows = await selectByColumns<ProviderPlayerMappingRow>(TABLES.providerPlayerMappings.name, {})
    return rows.map(rowToMapping)
  }

  async save(mapping: PlayerMapping): Promise<string> {
    const row = await insertReturning<ProviderPlayerMappingRow>(TABLES.providerPlayerMappings.name, {
      player_id: mapping.playerId,
      provider: mapping.provider,
      external_id: mapping.externalId,
      external_url: mapping.externalUrl ?? null,
      last_synced_at: mapping.lastSyncedAt,
      confidence: mapping.confidence,
      match_strategy: mapping.matchStrategy,
    })
    return row.id
  }

  async saveMany(mappings: PlayerMapping[]): Promise<string[]> {
    const ids: string[] = []
    for (const mapping of mappings) {
      ids.push(await this.save(mapping))
    }
    return ids
  }
}
