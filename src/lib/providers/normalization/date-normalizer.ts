import type { NormalizationResult } from './normalization-result'
import { normalized, unavailable, invalid } from './normalization-result'

const VERSION = '1.0'

export interface DateValue {
  date: string
  precision: 'full' | 'year-month' | 'year-only'
  timezone?: string
}

export function normalizeDate(raw: unknown): NormalizationResult<DateValue> {
  if (raw === null || raw === undefined || raw === '') {
    return unavailable(raw, VERSION, 'date value is empty')
  }
  if (typeof raw !== 'string') {
    return unavailable(raw, VERSION, 'date must be a string')
  }
  const trimmed = raw.trim()
  if (!trimmed) {
    return unavailable(raw, VERSION, 'date value is whitespace-only')
  }

  // ISO-8601 full date: 1996-05-15
  const isoFull = /^(\d{4})-(\d{2})-(\d{2})(T| )/
  const isoFullMatch = trimmed.match(isoFull)
  if (isoFullMatch) {
    const d = new Date(trimmed)
    if (!isNaN(d.getTime())) {
      return normalized(
        { date: d.toISOString(), precision: 'full', timezone: 'UTC' },
        raw,
        VERSION,
      )
    }
  }

  // ISO-8601 date-only: 1996-05-15
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/
  const dateOnlyMatch = trimmed.match(dateOnly)
  if (dateOnlyMatch) {
    const d = new Date(`${trimmed}T00:00:00.000Z`)
    if (!isNaN(d.getTime())) {
      return normalized(
        { date: d.toISOString(), precision: 'full', timezone: 'UTC' },
        raw,
        VERSION,
      )
    }
  }

  // Year-month: 1996-05
  const yearMonth = /^(\d{4})-(\d{2})$/
  if (yearMonth.test(trimmed)) {
    return normalized(
      { date: `${trimmed}-01T00:00:00.000Z`, precision: 'year-month', timezone: 'UTC' },
      raw,
      VERSION,
    )
  }

  // Year only: 1996
  const yearOnly = /^(\d{4})$/
  if (yearOnly.test(trimmed)) {
    return normalized(
      { date: `${trimmed}-01-01T00:00:00.000Z`, precision: 'year-only', timezone: 'UTC' },
      raw,
      VERSION,
    )
  }

  // DD/MM/YYYY or MM/DD/YYYY
  const slashDate = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
  const slashMatch = trimmed.match(slashDate)
  if (slashMatch) {
    // Try DD/MM/YYYY first (common in Europe)
    const d1 = new Date(`${slashMatch[3]}-${slashMatch[2]}-${slashMatch[1]}T00:00:00.000Z`)
    if (!isNaN(d1.getTime())) {
      return normalized(
        { date: d1.toISOString(), precision: 'full', timezone: 'UTC' },
        raw,
        VERSION,
      )
    }
  }

  // Human-readable: "May 15, 1996" or "15 May 1996"
  const d = new Date(trimmed)
  if (!isNaN(d.getTime())) {
    return normalized(
      { date: d.toISOString(), precision: 'full', timezone: 'UTC' },
      raw,
      VERSION,
    )
  }

  return invalid(raw, VERSION, [{ code: 'INVALID_DATE', message: `Cannot parse date: ${trimmed}`, rawValue: raw }])
}
