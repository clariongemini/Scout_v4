import type { ProviderName, CanonicalPlayerField } from '@/types/provider'
import { FieldRegistry } from '../core/field-registry'

export interface FieldMapperEntry {
  canonical: CanonicalPlayerField
  rawKey: string
  provider: ProviderName
}

export class FieldMapper {
  private entries: FieldMapperEntry[] = []

  constructor(private registry?: FieldRegistry) {}

  register(entry: FieldMapperEntry): void {
    this.entries.push(entry)
    this.registry?.register(entry.canonical, {
      provider: entry.provider,
      rawKey: entry.rawKey,
    })
  }

  registerBatch(entries: FieldMapperEntry[]): void {
    for (const e of entries) this.register(e)
  }

  getRawKey(canonical: CanonicalPlayerField, provider: ProviderName): string | undefined {
    return this.entries.find((e) => e.canonical === canonical && e.provider === provider)?.rawKey
  }

  getCanonical(rawKey: string, provider: ProviderName): CanonicalPlayerField | undefined {
    return this.entries.find((e) => e.rawKey === rawKey && e.provider === provider)?.canonical
  }

  getProviderKeys(provider: ProviderName): Map<CanonicalPlayerField, string> {
    const map = new Map<CanonicalPlayerField, string>()
    for (const e of this.entries) {
      if (e.provider === provider) map.set(e.canonical, e.rawKey)
    }
    return map
  }

  getCanonicalKeys(): CanonicalPlayerField[] {
    return [...new Set(this.entries.map((e) => e.canonical))]
  }

  hasMapping(canonical: CanonicalPlayerField, provider: ProviderName): boolean {
    return this.entries.some((e) => e.canonical === canonical && e.provider === provider)
  }

  entriesForProvider(provider: ProviderName): FieldMapperEntry[] {
    return this.entries.filter((e) => e.provider === provider)
  }
}
