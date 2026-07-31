import { SOFASCORE_ID_MAP, SOFASCORE_PLAYERS } from '@/lib/report-data/player-registry'
import type { PlayerMapping } from './player-mapping'

const SEED_SYNC_TIMESTAMP = '2026-07-31T00:00:00.000Z'

export function seedPlayerMappings(): PlayerMapping[] {
  const mappings: PlayerMapping[] = []

  for (const [internalId, sofascoreId] of Object.entries(SOFASCORE_ID_MAP)) {
    const player = SOFASCORE_PLAYERS[String(sofascoreId)]
    if (!player) continue
    mappings.push({
      id: `seed-${internalId}-sofascore`,
      playerId: internalId,
      provider: 'sofascore',
      externalId: String(sofascoreId),
      lastSyncedAt: SEED_SYNC_TIMESTAMP,
      confidence: 1.0,
      matchStrategy: 'seed',
    })
  }

  mappings.sort((a, b) => a.playerId.localeCompare(b.playerId))
  return mappings
}
