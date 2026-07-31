import type { CanonicalPlayerField } from '@/types/provider'

export interface FieldMappingEntry {
  sofastKey: string
  canonical: CanonicalPlayerField
  extractor: 'player' | 'player.nested'
  nestedPath?: string[]
}

export const SOFASCORE_FIELD_MAP: FieldMappingEntry[] = [
  { sofastKey: 'id', canonical: 'dateOfBirth', extractor: 'player.nested', nestedPath: ['dateOfBirth'] },
  { sofastKey: 'height', canonical: 'height', extractor: 'player' },
  { sofastKey: 'weight', canonical: 'weight', extractor: 'player' },
  { sofastKey: 'preferredFoot', canonical: 'foot', extractor: 'player' },
  { sofastKey: 'position', canonical: 'position', extractor: 'player' },
  { sofastKey: 'nationality', canonical: 'citizenship', extractor: 'player' },
  { sofastKey: 'shirtNumber', canonical: 'shirtNumber', extractor: 'player' },
]

export function getCanonicalField(sofastKey: string): CanonicalPlayerField | undefined {
  return SOFASCORE_FIELD_MAP.find((e) => e.sofastKey === sofastKey)?.canonical
}

export function getSofastKey(canonical: CanonicalPlayerField): string | undefined {
  return SOFASCORE_FIELD_MAP.find((e) => e.canonical === canonical)?.sofastKey
}
