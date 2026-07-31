import type { NormalizationResult } from './normalization-result'
import { normalized, unavailable, invalid } from './normalization-result'

const VERSION = '1.0'

export interface IdentifierValue {
  type: 'internal' | 'provider' | 'slug' | 'url'
  value: string
  source?: string
}

export function normalizeIdentifier(raw: unknown, type: IdentifierValue['type']): NormalizationResult<IdentifierValue> {
  if (raw === null || raw === undefined) {
    return unavailable(raw, VERSION, 'identifier is null/undefined')
  }

  if (typeof raw === 'number') {
    if (!isFinite(raw)) {
      return invalid(raw, VERSION, [{ code: 'INVALID_IDENTIFIER', message: `Non-finite number identifier: ${raw}`, rawValue: raw }])
    }
    return normalized({ type, value: String(raw) }, raw, VERSION)
  }

  if (typeof raw !== 'string') {
    return unavailable(raw, VERSION, 'identifier must be string or number')
  }

  const trimmed = raw.trim()
  if (!trimmed) return unavailable(raw, VERSION, 'identifier is whitespace-only')

  return normalized({ type, value: trimmed }, raw, VERSION)
}

export function normalizeSlug(raw: unknown): NormalizationResult<IdentifierValue> {
  return normalizeIdentifier(raw, 'slug')
}

export function normalizeProviderId(raw: unknown): NormalizationResult<IdentifierValue> {
  return normalizeIdentifier(raw, 'provider')
}
