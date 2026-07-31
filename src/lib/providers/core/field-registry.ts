import type { CanonicalPlayerField, ProviderName } from '@/types/provider'

export interface ProviderFieldMapping {
  provider: ProviderName
  rawKey: string
  description?: string
}

export interface FieldEntry {
  canonical: CanonicalPlayerField
  mappings: ProviderFieldMapping[]
}

export class FieldRegistry {
  private fields = new Map<CanonicalPlayerField, FieldEntry>()

  register(field: CanonicalPlayerField, mapping: ProviderFieldMapping): void {
    const existing = this.fields.get(field)
    if (existing) {
      existing.mappings.push(mapping)
    } else {
      this.fields.set(field, { canonical: field, mappings: [mapping] })
    }
  }

  getProviders(field: CanonicalPlayerField): ProviderName[] {
    const entry = this.fields.get(field)
    if (!entry) return []
    return [...new Set(entry.mappings.map((m) => m.provider))]
  }

  getRawKeys(field: CanonicalPlayerField): string[] {
    const entry = this.fields.get(field)
    if (!entry) return []
    return entry.mappings.map((m) => m.rawKey)
  }

  getMappings(field: CanonicalPlayerField): ProviderFieldMapping[] {
    return this.fields.get(field)?.mappings ?? []
  }

  hasField(field: CanonicalPlayerField): boolean {
    return this.fields.has(field)
  }

  allFields(): CanonicalPlayerField[] {
    return Array.from(this.fields.keys())
  }

  entries(): FieldEntry[] {
    return Array.from(this.fields.values())
  }
}
