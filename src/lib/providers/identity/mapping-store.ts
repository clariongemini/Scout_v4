import type { ProviderName } from '@/types/provider'
import type { PlayerMapping } from './player-mapping'

export interface PlayerMappingStore {
  getByProviderExternal(provider: ProviderName, externalId: string): Promise<PlayerMapping | null>
  getByPlayerId(playerId: string): Promise<PlayerMapping[]>
  getAll(): Promise<PlayerMapping[]>
  save(mapping: PlayerMapping): Promise<string>
  saveMany(mappings: PlayerMapping[]): Promise<string[]>
}
