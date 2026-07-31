import type { NormalizationResult } from './normalization-result'
import { normalized, unavailable, invalid } from './normalization-result'
import type { MoneyValue } from './normalized-value'

const VERSION = '1.0'

const CURRENCY_SYMBOLS: Record<string, string> = {
  '€': 'EUR',
  '$': 'USD',
  '£': 'GBP',
  '¥': 'JPY',
  '₺': 'TRY',
}

const CURRENCY_CODES = new Set(['EUR', 'USD', 'GBP', 'JPY', 'TRY', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'RUB', 'BRL', 'ARS', 'AED', 'SAR'])

const SUFFIX_MULTIPLIER: Record<string, number> = {
  m: 1_000_000,
  M: 1_000_000,
  mio: 1_000_000,
  Mio: 1_000_000,
  k: 1_000,
  K: 1_000,
  bn: 1_000_000_000,
  B: 1_000_000_000,
}

function extractCurrency(raw: string): { currency: string; rest: string } | null {
  const trimmed = raw.trim()
  // Symbol prefix
  const symbol = CURRENCY_SYMBOLS[trimmed[0]]
  if (symbol) return { currency: symbol, rest: trimmed.slice(1).trim() }
  // Three-letter code prefix
  const code = trimmed.slice(0, 3).toUpperCase()
  if (CURRENCY_CODES.has(code)) {
    return { currency: code, rest: trimmed.slice(3).trim() }
  }
  return null
}

function parseSuffixedNumber(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '.').replace(/\s/g, '')
  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)([mMkKbB][io]?)?$/)
  if (!match) return null
  const num = parseFloat(match[1])
  if (isNaN(num)) return null
  const suffix = match[2]
  const multiplier = suffix ? (SUFFIX_MULTIPLIER[suffix] ?? 1) : 1
  return num * multiplier
}

export function normalizeMoney(raw: unknown, valuationDate?: string): NormalizationResult<MoneyValue> {
  if (raw === null || raw === undefined || raw === '') {
    return unavailable(raw, VERSION, 'money value is empty')
  }

  if (typeof raw === 'number') {
    if (!isFinite(raw)) {
      return invalid(raw, VERSION, [{ code: 'INVALID_MONEY', message: `Non-finite number: ${raw}`, rawValue: raw }])
    }
    return normalized(
      { amount: raw, currency: 'EUR', valuationDate },
      raw,
      VERSION,
    )
  }

  if (typeof raw !== 'string') {
    return unavailable(raw, VERSION, 'money value must be string or number')
  }

  const trimmed = raw.trim()
  if (!trimmed) {
    return unavailable(raw, VERSION, 'money value is whitespace-only')
  }

  const extracted = extractCurrency(trimmed)
  if (!extracted) {
    return normalized(
      { amount: parseSuffixedNumber(trimmed) ?? 0, currency: 'EUR', valuationDate },
      raw,
      VERSION,
    )
  }

  const amount = parseSuffixedNumber(extracted.rest)
  if (amount === null || !isFinite(amount)) {
    return invalid(raw, VERSION, [{ code: 'INVALID_MONEY', message: `Cannot parse amount: ${extracted.rest}`, rawValue: raw }])
  }

  return normalized(
    { amount, currency: extracted.currency, valuationDate },
    raw,
    VERSION,
  )
}
