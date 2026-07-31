import type { ProviderName } from '@/types/provider'
import type { PlayerMapping } from './player-mapping'
import type { PlayerMappingStore } from './mapping-store'

export class MemoryPlayerMappingStore implements PlayerMappingStore {
  private mappings = new Map<string, PlayerMapping>()

  constructor(seed?: PlayerMapping[]) {
    if (seed) {
      for (const mapping of seed) this.mappings.set(mapping.id, mapping)
    }
  }

  async getByProviderExternal(provider: ProviderName, externalId: string): Promise<PlayerMapping | null> {
    for (const mapping of this.mappings.values()) {
      if (mapping.provider === provider && mapping.externalId === externalId) return mapping
    }
    return null
  }

  async getByPlayerId(playerId: string): Promise<PlayerMapping[]> {
    return [...this.mappings.values()].filter((m) => m.playerId === playerId)
  }

  async getAll(): Promise<PlayerMapping[]> {
    return [...this.mappings.values()]
  }

  async save(mapping: PlayerMapping): Promise<string> {
    this.mappings.set(mapping.id, { ...mapping })
    return mapping.id
  }

  async saveMany(mappings: PlayerMapping[]): Promise<string[]> {
    for (const mapping of mappings) this.mappings.set(mapping.id, { ...mapping })
    return mappings.map((m) => m.id)
  }

  clear(): void {
    this.mappings.clear()
  }
}
