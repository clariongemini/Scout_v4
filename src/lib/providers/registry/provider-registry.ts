import type { ProviderName } from '@/types/provider'
import type { ProviderRegistryEntry } from './registry-types'

export class ProviderRegistry {
  private entries = new Map<ProviderName, ProviderRegistryEntry>()

  constructor(initial: readonly ProviderRegistryEntry[] = []) {
    for (const entry of initial) this.register(entry)
  }

  register(entry: ProviderRegistryEntry): void {
    this.entries.set(entry.provider, entry)
  }

  get(provider: ProviderName): ProviderRegistryEntry | undefined {
    return this.entries.get(provider)
  }

  require(provider: ProviderName): ProviderRegistryEntry {
    const entry = this.entries.get(provider)
    if (!entry) throw new Error(`Provider not registered: ${provider}`)
    return entry
  }

  has(provider: ProviderName): boolean {
    return this.entries.has(provider)
  }

  all(): ProviderRegistryEntry[] {
    return Array.from(this.entries.values())
  }

  providers(): ProviderName[] {
    return Array.from(this.entries.keys())
  }

  filter(predicate: (entry: ProviderRegistryEntry) => boolean): ProviderRegistryEntry[] {
    return this.all().filter(predicate)
  }

  statuses(): Record<ProviderName, ProviderRegistryEntry['operationalStatus']> {
    return Object.fromEntries(
      Array.from(this.entries.entries()).map(([provider, entry]) => [provider, entry.operationalStatus]),
    ) as Record<ProviderName, ProviderRegistryEntry['operationalStatus']>
  }
}
