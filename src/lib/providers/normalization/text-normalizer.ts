import type { NormalizationResult } from './normalization-result'
import { normalized, unavailable } from './normalization-result'

const VERSION = '1.0'

export function normalizeText(raw: unknown, maxLength?: number): NormalizationResult<string> {
  if (raw === null || raw === undefined) {
    return unavailable(raw, VERSION, 'text is null/undefined')
  }

  if (typeof raw === 'number') {
    return normalized(String(raw), raw, VERSION)
  }

  if (typeof raw !== 'string') {
    return unavailable(raw, VERSION, 'text must be a string')
  }

  const trimmed = raw.trim()
  if (!trimmed) return unavailable(raw, VERSION, 'text is whitespace-only')

  const result = maxLength && trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed
  return normalized(result, raw, VERSION)
}

export function normalizeFoot(raw: unknown): NormalizationResult<string> {
  const result = normalizeText(raw)
  if (result.status !== 'NORMALIZED') return result

  const lower = result.value!.toLowerCase()
  if (lower === 'right' || lower === 'r' || lower === 'sağ' || lower === 'sag') {
    return normalized('right', raw, VERSION)
  }
  if (lower === 'left' || lower === 'l' || lower === 'sol') {
    return normalized('left', raw, VERSION)
  }
  if (lower === 'both' || lower === 'ambidextrous' || lower === 'her iki') {
    return normalized('both', raw, VERSION)
  }
  return normalized(result.value!, raw, VERSION)
}
