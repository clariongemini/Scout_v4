import { test, expect } from '@playwright/test'
import { normalizeDate } from '../../src/lib/providers/normalization/date-normalizer'
import { normalizeMoney } from '../../src/lib/providers/normalization/money-normalizer'
import { normalizeHeight, normalizeWeight } from '../../src/lib/providers/normalization/unit-normalizer'
import { normalizePosition } from '../../src/lib/providers/normalization/position-normalizer'
import { normalizeText, normalizeFoot } from '../../src/lib/providers/normalization/text-normalizer'
import { normalizeProviderId, normalizeSlug } from '../../src/lib/providers/normalization/identifier-normalizer'
import { FieldMapper } from '../../src/lib/providers/normalization/field-mapper'
import { normalized, unavailable, unmapped, invalid } from '../../src/lib/providers/normalization/normalization-result'

// ── Date Normalizer ────────────────────────────────────────────────────────

test('normalizeDate ISO full date', () => {
  const r = normalizeDate('1996-05-15')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.date).toContain('1996-05-15')
    expect(r.value.precision).toBe('full')
  }
})

test('normalizeDate ISO date-time', () => {
  const r = normalizeDate('1996-05-15T10:30:00.000Z')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.precision).toBe('full')
})

test('normalizeDate year-month', () => {
  const r = normalizeDate('1996-05')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.precision).toBe('year-month')
})

test('normalizeDate year only', () => {
  const r = normalizeDate('1996')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.precision).toBe('year-only')
    expect(r.value.date).toContain('1996-01-01')
  }
})

test('normalizeDate DD/MM/YYYY', () => {
  const r = normalizeDate('15/05/1996')
  expect(r.status).toBe('NORMALIZED')
})

test('normalizeDate human readable', () => {
  const r = normalizeDate('May 15, 1996')
  expect(r.status).toBe('NORMALIZED')
})

test('normalizeDate invalid returns INVALID', () => {
  const r = normalizeDate('not-a-date')
  expect(r.status).toBe('INVALID')
})

test('normalizeDate null returns UNAVAILABLE', () => {
  expect(normalizeDate(null).status).toBe('UNAVAILABLE')
})

test('normalizeDate empty string returns UNAVAILABLE', () => {
  expect(normalizeDate('').status).toBe('UNAVAILABLE')
})

// ── Money Normalizer ────────────────────────────────────────────────────────

test('normalizeMoney EUR symbol', () => {
  const r = normalizeMoney('€50m')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.amount).toBe(50_000_000)
    expect(r.value.currency).toBe('EUR')
  }
})

test('normalizeMoney USD symbol', () => {
  const r = normalizeMoney('$10M')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.amount).toBe(10_000_000)
    expect(r.value.currency).toBe('USD')
  }
})

test('normalizeMoney GBP code', () => {
  const r = normalizeMoney('GBP 5m')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.amount).toBe(5_000_000)
    expect(r.value.currency).toBe('GBP')
  }
})

test('normalizeMoney number input', () => {
  const r = normalizeMoney(50000000)
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.amount).toBe(50_000_000)
    expect(r.value.currency).toBe('EUR')
  }
})

test('normalizeMoney localized separator', () => {
  const r = normalizeMoney('€1,5M')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.amount).toBe(1_500_000)
})

test('normalizeMoney unknown currency defaults EUR', () => {
  const r = normalizeMoney('25k')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.amount).toBe(25_000)
    expect(r.value.currency).toBe('EUR')
  }
})

test('normalizeMoney with valuationDate', () => {
  const r = normalizeMoney('€30m', '2026-01-15')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.valuationDate).toBe('2026-01-15')
})

test('normalizeMoney null returns UNAVAILABLE', () => {
  expect(normalizeMoney(null).status).toBe('UNAVAILABLE')
})

test('normalizeMoney non-finite returns INVALID', () => {
  const r = normalizeMoney(Infinity)
  expect(r.status).toBe('INVALID')
})

// ── Height Normalizer ──────────────────────────────────────────────────────

test('normalizeHeight cm string', () => {
  const r = normalizeHeight('185 cm')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.value).toBe(185)
    expect(r.value.unit).toBe('cm')
  }
})

test('normalizeHeight meters string', () => {
  const r = normalizeHeight('1.85 m')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.value).toBe(185)
    expect(r.value.unit).toBe('cm')
  }
})

test('normalizeHeight feet/inches', () => {
  const r = normalizeHeight("6'2\"")
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.value).toBe(188)
    expect(r.value.unit).toBe('cm')
  }
})

test('normalizeHeight bare number > 3 is cm', () => {
  const r = normalizeHeight(185)
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.unit).toBe('cm')
})

test('normalizeHeight bare number < 3 is meters', () => {
  const r = normalizeHeight(1.85)
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.value).toBe(185)
})

test('normalizeHeight null returns UNAVAILABLE', () => {
  expect(normalizeHeight(null).status).toBe('UNAVAILABLE')
})

test('normalizeHeight malformed returns INVALID', () => {
  expect(normalizeHeight('xyz').status).toBe('INVALID')
})

// ── Weight Normalizer ──────────────────────────────────────────────────────

test('normalizeWeight kg string', () => {
  const r = normalizeWeight('80 kg')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.value).toBe(80)
    expect(r.value.unit).toBe('kg')
  }
})

test('normalizeWeight lbs conversion', () => {
  const r = normalizeWeight('176 lbs')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.value).toBeCloseTo(79.8, 0)
    expect(r.value.unit).toBe('kg')
  }
})

test('normalizeWeight bare number', () => {
  const r = normalizeWeight(80)
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.value).toBe(80)
    expect(r.value.unit).toBe('kg')
  }
})

test('normalizeWeight bare number > 200 treated as lbs', () => {
  const r = normalizeWeight(220)
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.value).toBeLessThan(150)
})

// ── Position Normalizer ────────────────────────────────────────────────────

test('normalizePosition GK', () => {
  const r = normalizePosition('GK')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.code).toBe('GK')
    expect(r.value.family).toBe('GK')
  }
})

test('normalizePosition lowercase alias', () => {
  const r = normalizePosition('striker')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.code).toBe('CF')
})

test('normalizePosition Turkish alias', () => {
  const r = normalizePosition('kaleci')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.code).toBe('GK')
})

test('normalizePosition CB has side center', () => {
  const r = normalizePosition('CB')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.side).toBe('CENTER')
})

test('normalizePosition unknown returns UNMAPPED', () => {
  const r = normalizePosition('quantum-defender')
  expect(r.status).toBe('UNMAPPED')
})

test('normalizePosition null returns UNMAPPED', () => {
  const r = normalizePosition(null)
  expect(r.status).toBe('UNMAPPED')
})

test('normalizePosition empty returns UNMAPPED', () => {
  const r = normalizePosition('')
  expect(r.status).toBe('UNMAPPED')
})

// ── Text Normalizer ────────────────────────────────────────────────────────

test('normalizeText trims and returns', () => {
  const r = normalizeText('  hello world  ')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value).toBe('hello world')
})

test('normalizeText null returns UNAVAILABLE', () => {
  expect(normalizeText(null).status).toBe('UNAVAILABLE')
})

test('normalizeText number input', () => {
  const r = normalizeText(42)
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value).toBe('42')
})

// ── Foot Normalizer ────────────────────────────────────────────────────────

test('normalizeFoot right', () => {
  const r = normalizeFoot('right')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value).toBe('right')
})

test('normalizeFoot Turkish sag', () => {
  const r = normalizeFoot('sağ')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value).toBe('right')
})

test('normalizeFoot both', () => {
  const r = normalizeFoot('both')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value).toBe('both')
})

// ── Identifier Normalizer ──────────────────────────────────────────────────

test('normalizeProviderId string', () => {
  const r = normalizeProviderId('824509')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') {
    expect(r.value.value).toBe('824509')
    expect(r.value.type).toBe('provider')
  }
})

test('normalizeProviderId number', () => {
  const r = normalizeProviderId(824509)
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.value).toBe('824509')
})

test('normalizeSlug', () => {
  const r = normalizeSlug('mauro-icardi')
  expect(r.status).toBe('NORMALIZED')
  if (r.status === 'NORMALIZED') expect(r.value.type).toBe('slug')
})

// ── FieldMapper ────────────────────────────────────────────────────────────

test('FieldMapper registers and queries', () => {
  const mapper = new FieldMapper()
  mapper.register({ canonical: 'goals', rawKey: 'goal', provider: 'sofascore' })
  mapper.register({ canonical: 'assists', rawKey: 'assist', provider: 'sofascore' })
  mapper.register({ canonical: 'goals', rawKey: 'Gls', provider: 'fbref' })

  expect(mapper.getRawKey('goals', 'sofascore')).toBe('goal')
  expect(mapper.getCanonical('Gls', 'fbref')).toBe('goals')
  expect(mapper.hasMapping('goals', 'sofascore')).toBe(true)
  expect(mapper.hasMapping('assists', 'fbref')).toBe(false)
})

test('FieldMapper batch register', () => {
  const mapper = new FieldMapper()
  mapper.registerBatch([
    { canonical: 'goals', rawKey: 'goal', provider: 'sofascore' },
    { canonical: 'assists', rawKey: 'assist', provider: 'sofascore' },
  ])
  expect(mapper.entriesForProvider('sofascore')).toHaveLength(2)
})

test('FieldMapper getProviderKeys', () => {
  const mapper = new FieldMapper()
  mapper.register({ canonical: 'goals', rawKey: 'goal', provider: 'sofascore' })
  const keys = mapper.getProviderKeys('sofascore')
  expect(keys.get('goals')).toBe('goal')
})

// ── Normalization Result Helpers ───────────────────────────────────────────

test('normalized creates NORMALIZED result', () => {
  const r = normalized(42, '42', '1.0')
  expect(r.status).toBe('NORMALIZED')
  expect(r.value).toBe(42)
  expect(r.issues).toHaveLength(0)
})

test('unavailable creates UNAVAILABLE result', () => {
  const r = unavailable(null, '1.0', 'no data')
  expect(r.status).toBe('UNAVAILABLE')
  expect(r.value).toBeNull()
  expect(r.issues).toHaveLength(1)
})

test('unmapped creates UNMAPPED result', () => {
  const r = unmapped('unknown-pos', '1.0', 'position not found')
  expect(r.status).toBe('UNMAPPED')
  expect(r.value).toBeNull()
})

test('invalid creates INVALID result', () => {
  const r = invalid('bad-data', '1.0', [{ code: 'PARSE_ERROR', message: 'cannot parse', rawValue: 'bad-data' }])
  expect(r.status).toBe('INVALID')
  expect(r.value).toBeNull()
  expect(r.issues).toHaveLength(1)
})

test('results are frozen (immutable)', () => {
  const r = normalized(42, '42', '1.0')
  expect(() => { (r as unknown as { value: number }).value = 99 }).toThrow()
})

// ── Determinism ────────────────────────────────────────────────────────────

test('deterministic output for same input', () => {
  const r1 = normalizeDate('1996-05-15')
  const r2 = normalizeDate('1996-05-15')
  expect(r1.status).toBe('NORMALIZED')
  expect(r2.status).toBe('NORMALIZED')
  if (r1.status === 'NORMALIZED' && r2.status === 'NORMALIZED') {
    expect(r1.value.date).toBe(r2.value.date)
  }
})

// ── Null/Zero/Empty Distinction ───────────────────────────────────────────

test('normalizeHeight distinguishes zero from empty', () => {
  const empty = normalizeHeight('')
  const zero = normalizeHeight(0)
  const valid = normalizeHeight(185)
  expect(empty.status).toBe('UNAVAILABLE')
  expect(zero.status).toBe('INVALID')
  expect(valid.status).toBe('NORMALIZED')
})

// ── Normalization Version ─────────────────────────────────────────────────

test('results carry normalization version', () => {
  const r = normalizeDate('1996-05-15')
  if (r.status === 'NORMALIZED') {
    expect(r.normalizationVersion).toBeTruthy()
  }
})
