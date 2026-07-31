import type { ProviderName } from '@/types/provider'

export type MatchStrategy = 'exact' | 'fuzzy' | 'manual' | 'seed'

export interface PlayerMapping {
  id: string
  playerId: string
  provider: ProviderName
  externalId: string
  externalUrl?: string
  lastSyncedAt: string
  confidence: number
  matchStrategy: MatchStrategy
}

export type NewPlayerMapping = Omit<PlayerMapping, 'id'>
