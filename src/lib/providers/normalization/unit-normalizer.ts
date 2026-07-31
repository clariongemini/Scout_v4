import type { NormalizationResult } from './normalization-result'
import { normalized, unavailable, invalid } from './normalization-result'
import type { MeasurementValue } from './normalized-value'

const VERSION = '1.0'

const CM_PATTERN = /^(\d+(?:\.\d+)?)\s*cm$/i
const M_PATTERN = /^(\d+(?:\.\d+)?)\s*m(?:eter)?s?$/i
const KG_PATTERN = /^(\d+(?:\.\d+)?)\s*kg$/i
const FT_INCH_PATTERN = /^(\d+)['′]\s*(\d+)?["″]?$/i
const LB_PATTERN = /^(\d+(?:\.\d+)?)\s*lbs?$/i

export function normalizeHeight(raw: unknown): NormalizationResult<MeasurementValue> {
  if (raw === null || raw === undefined || raw === '') {
    return unavailable(raw, VERSION, 'height value is empty')
  }

  if (typeof raw === 'number') {
    if (!isFinite(raw) || raw <= 0) {
      return invalid(raw, VERSION, [{ code: 'INVALID_HEIGHT', message: `Non-positive height: ${raw}`, rawValue: raw }])
    }
    // Assume cm if > 3, meters if < 3 → convert to cm
    const valueInCm = raw > 3 ? raw : raw * 100
    return normalized({ value: valueInCm, unit: 'cm' }, raw, VERSION)
  }

  if (typeof raw !== 'string') {
    return unavailable(raw, VERSION, 'height must be string or number')
  }

  const trimmed = raw.trim()
  if (!trimmed) return unavailable(raw, VERSION, 'height is whitespace-only')

  const cmMatch = trimmed.match(CM_PATTERN)
  if (cmMatch) {
    const val = parseFloat(cmMatch[1])
    if (isNaN(val) || val <= 0) {
      return invalid(raw, VERSION, [{ code: 'INVALID_HEIGHT', message: `Invalid cm value: ${trimmed}`, rawValue: raw }])
    }
    return normalized({ value: val, unit: 'cm' }, raw, VERSION)
  }

  const mMatch = trimmed.match(M_PATTERN)
  if (mMatch) {
    const val = parseFloat(mMatch[1])
    if (isNaN(val) || val <= 0) {
      return invalid(raw, VERSION, [{ code: 'INVALID_HEIGHT', message: `Invalid m value: ${trimmed}`, rawValue: raw }])
    }
    return normalized({ value: val * 100, unit: 'cm' }, raw, VERSION)
  }

  // Feet'inches → cm
  const ftMatch = trimmed.match(FT_INCH_PATTERN)
  if (ftMatch) {
    const ft = parseInt(ftMatch[1], 10)
    const inches = ftMatch[2] ? parseInt(ftMatch[2], 10) : 0
    const totalCm = Math.round(ft * 30.48 + inches * 2.54)
    if (totalCm <= 0) {
      return invalid(raw, VERSION, [{ code: 'INVALID_HEIGHT', message: `Invalid ft/in value: ${trimmed}`, rawValue: raw }])
    }
    return normalized({ value: totalCm, unit: 'cm' }, raw, VERSION)
  }

  // Bare number
  const bare = parseFloat(trimmed)
  if (!isNaN(bare) && bare > 0) {
    // If > 3, likely cm. If 1-3, likely meters.
    if (bare > 3) {
      return normalized({ value: bare, unit: 'cm' }, raw, VERSION)
    }
    return normalized({ value: bare * 100, unit: 'cm' }, raw, VERSION)
  }

  return invalid(raw, VERSION, [{ code: 'INVALID_HEIGHT', message: `Cannot parse height: ${trimmed}`, rawValue: raw }])
}

export function normalizeWeight(raw: unknown): NormalizationResult<MeasurementValue> {
  if (raw === null || raw === undefined || raw === '') {
    return unavailable(raw, VERSION, 'weight value is empty')
  }

  if (typeof raw === 'number') {
    if (!isFinite(raw) || raw <= 0) {
      return invalid(raw, VERSION, [{ code: 'INVALID_WEIGHT', message: `Non-positive weight: ${raw}`, rawValue: raw }])
    }
    // If > 200, likely lbs. Otherwise kg.
    if (raw > 200) {
      return normalized({ value: Math.round(raw * 0.453592 * 10) / 10, unit: 'kg' }, raw, VERSION)
    }
    return normalized({ value: raw, unit: 'kg' }, raw, VERSION)
  }

  if (typeof raw !== 'string') {
    return unavailable(raw, VERSION, 'weight must be string or number')
  }

  const trimmed = raw.trim()
  if (!trimmed) return unavailable(raw, VERSION, 'weight is whitespace-only')

  const kgMatch = trimmed.match(KG_PATTERN)
  if (kgMatch) {
    const val = parseFloat(kgMatch[1])
    if (isNaN(val) || val <= 0) {
      return invalid(raw, VERSION, [{ code: 'INVALID_WEIGHT', message: `Invalid kg value: ${trimmed}`, rawValue: raw }])
    }
    return normalized({ value: val, unit: 'kg' }, raw, VERSION)
  }

  const lbMatch = trimmed.match(LB_PATTERN)
  if (lbMatch) {
    const val = parseFloat(lbMatch[1])
    if (isNaN(val) || val <= 0) {
      return invalid(raw, VERSION, [{ code: 'INVALID_WEIGHT', message: `Invalid lb value: ${trimmed}`, rawValue: raw }])
    }
    return normalized({ value: Math.round(val * 0.453592 * 10) / 10, unit: 'kg' }, raw, VERSION)
  }

  // Bare number
  const bare = parseFloat(trimmed)
  if (!isNaN(bare) && bare > 0) {
    // If > 200, likely lbs. Otherwise kg.
    if (bare > 200) {
      return normalized({ value: Math.round(bare * 0.453592 * 10) / 10, unit: 'kg' }, raw, VERSION)
    }
    return normalized({ value: bare, unit: 'kg' }, raw, VERSION)
  }

  return invalid(raw, VERSION, [{ code: 'INVALID_WEIGHT', message: `Cannot parse weight: ${trimmed}`, rawValue: raw }])
}
