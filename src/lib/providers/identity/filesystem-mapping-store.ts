import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { ProviderName } from '@/types/provider'
import type { PlayerMapping } from './player-mapping'
import type { PlayerMappingStore } from './mapping-store'

export class FilesystemPlayerMappingStore implements PlayerMappingStore {
  constructor(private basePath: string) {}

  private mappingFile(provider: ProviderName, externalId: string): string {
    return join(this.basePath, 'mappings', provider, `${externalId}.json`)
  }

  private async readFileOrNull<T>(path: string): Promise<T | null> {
    try {
      return JSON.parse(readFileSync(path, 'utf-8')) as T
    } catch {
      return null
    }
  }

  async getByProviderExternal(provider: ProviderName, externalId: string): Promise<PlayerMapping | null> {
    return this.readFileOrNull(this.mappingFile(provider, externalId))
  }

  async getByPlayerId(playerId: string): Promise<PlayerMapping[]> {
    const root = join(this.basePath, 'mappings')
    if (!existsSync(root)) return []
    const result: PlayerMapping[] = []
    for (const provider of readdirSync(root)) {
      const providerDir = join(root, provider)
      if (!existsSync(providerDir)) continue
      for (const file of readdirSync(providerDir)) {
        if (!file.endsWith('.json')) continue
        const mapping = await this.readFileOrNull<PlayerMapping>(join(providerDir, file))
        if (mapping && mapping.playerId === playerId) result.push(mapping)
      }
    }
    return result
  }

  async getAll(): Promise<PlayerMapping[]> {
    const root = join(this.basePath, 'mappings')
    if (!existsSync(root)) return []
    const result: PlayerMapping[] = []
    for (const provider of readdirSync(root)) {
      const providerDir = join(root, provider)
      if (!existsSync(providerDir)) continue
      for (const file of readdirSync(providerDir)) {
        if (!file.endsWith('.json')) continue
        const mapping = await this.readFileOrNull<PlayerMapping>(join(providerDir, file))
        if (mapping) result.push(mapping)
      }
    }
    return result
  }

  async save(mapping: PlayerMapping): Promise<string> {
    const dir = join(this.basePath, 'mappings', mapping.provider)
    mkdirSync(dir, { recursive: true })
    writeFileSync(this.mappingFile(mapping.provider, mapping.externalId), JSON.stringify(mapping, null, 2), 'utf-8')
    return mapping.id
  }

  async saveMany(mappings: PlayerMapping[]): Promise<string[]> {
    for (const mapping of mappings) await this.save(mapping)
    return mappings.map((m) => m.id)
  }
}
