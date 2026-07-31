import { test, expect } from '@playwright/test'
import { DefaultConflictDetector, valuesEquivalent, severityFor, resolveConflict } from '../../src/lib/providers/conflict'
import type { ObservationRecord } from '../../src/lib/providers/storage/types'
import { MemoryObservationStore } from '../../src/lib/providers/storage/memory-observation-store'

function obs(partial: Partial<ObservationRecord> & { id: string; provider: ObservationRecord['provider']; value: unknown }): ObservationRecord {
  return {
    id: partial.id,
    ingestionRunId: partial.ingestionRunId ?? 'run-1',
    canonicalPlayerId: partial.canonicalPlayerId ?? '31826',
    provider: partial.provider,
    providerPlayerId: partial.providerPlayerId ?? 'ext-1',
    canonicalField: partial.canonicalField ?? 'height',
    value: partial.value,
    valueType: partial.valueType ?? 'number',
    status: partial.status ?? 'VALID',
    confidence: partial.confidence ?? 1,
    rawPayloadRef: partial.rawPayloadRef ?? 'raw/1',
    normalizationVersion: partial.normalizationVersion ?? '1.0',
    fetchedAt: partial.fetchedAt ?? '2026-07-31T00:00:00.000Z',
    observedAt: partial.observedAt,
    metadata: partial.metadata,
  }
}

const detector = new DefaultConflictDetector()

test('identical values from two providers are CORROBORATED', () => {
  const report = detector.detect('31826', [
    obs({ id: 'a', provider: 'sofascore', canonicalField: 'height', value: 196, fetchedAt: '2026-07-31T00:00:00.000Z' }),
    obs({ id: 'b', provider: 'fbref', canonicalField: 'height', value: 196, fetchedAt: '2026-07-30T00:00:00.000Z' }),
  ])
  expect(report.summary.total).toBe(1)
  expect(report.summary.corroborated).toBe(1)
  expect(report.conflicts[0].severity).toBe('CORROBORATED')
  expect(report.conflicts[0].resolution).toBeUndefined()
})

test('different numeric values are MAJOR conflict with resolution', () => {
  const report = detector.detect('31826', [
    obs({ id: 'a', provider: 'sofascore', canonicalField: 'height', value: 196, fetchedAt: '2026-07-31T00:00:00.000Z' }),
    obs({ id: 'b', provider: 'fbref', canonicalField: 'height', value: 170, fetchedAt: '2026-07-30T00:00:00.000Z' }),
  ])
  expect(report.summary.major).toBe(1)
  expect(report.conflicts[0].severity).toBe('MAJOR')
  expect(report.conflicts[0].resolution?.chosenObservationId).toBe('a')
  expect(report.conflicts[0].resolution?.rationale.join(' ')).toContain('newer')
})

test('equivalent normalized strings are CORROBORATED', () => {
  const report = detector.detect('31826', [
    obs({ id: 'a', provider: 'sofascore', canonicalField: 'foot', value: 'left', valueType: 'string' }),
    obs({ id: 'b', provider: 'fbref', canonicalField: 'foot', value: 'Left Foot', valueType: 'string' }),
  ])
  expect(report.conflicts[0].severity).toBe('CORROBORATED')
})

test('measurement values with equivalent magnitude are CORROBORATED', () => {
  const report = detector.detect('31826', [
    obs({ id: 'a', provider: 'sofascore', canonicalField: 'height', value: { value: 196, unit: 'cm' } }),
    obs({ id: 'b', provider: 'fbref', canonicalField: 'height', value: { value: 1.96, unit: 'm' } }),
  ])
  expect(report.conflicts[0].severity).toBe('CORROBORATED')
})

test('near-equal numeric values are MINOR', () => {
  const report = detector.detect('31826', [
    obs({ id: 'a', provider: 'sofascore', canonicalField: 'height', value: 196, fetchedAt: '2026-07-31T00:00:00.000Z' }),
    obs({ id: 'b', provider: 'fbref', canonicalField: 'height', value: 195, fetchedAt: '2026-07-30T00:00:00.000Z' }),
  ])
  expect(report.conflicts[0].severity).toBe('MINOR')
  expect(report.conflicts[0].resolution?.chosenObservationId).toBe('a')
})

test('resolution picks higher confidence when fetchedAt ties', () => {
  const report = detector.detect('31826', [
    obs({ id: 'a', provider: 'sofascore', canonicalField: 'goals', value: 12, confidence: 0.9, fetchedAt: '2026-07-31T00:00:00.000Z' }),
    obs({ id: 'b', provider: 'fbref', canonicalField: 'goals', value: 10, confidence: 1, fetchedAt: '2026-07-31T00:00:00.000Z' }),
  ])
  expect(report.conflicts[0].resolution?.chosenObservationId).toBe('b')
  expect(report.conflicts[0].resolution?.rationale.join(' ')).toContain('confidence')
})

test('resolution falls back to provider priority', () => {
  const report = detector.detect('31826', [
    obs({ id: 'a', provider: 'fotmob', canonicalField: 'goals', value: 12, confidence: 1, fetchedAt: '2026-07-31T00:00:00.000Z' }),
    obs({ id: 'b', provider: 'sofascore', canonicalField: 'goals', value: 10, confidence: 1, fetchedAt: '2026-07-31T00:00:00.000Z' }),
  ])
  expect(report.conflicts[0].resolution?.chosenObservationId).toBe('b')
  expect(report.conflicts[0].resolution?.rationale.join(' ')).toContain('priority')
})

test('detector never mutates input observations', () => {
  const input = [
    obs({ id: 'a', provider: 'sofascore', canonicalField: 'height', value: 196 }),
    obs({ id: 'b', provider: 'fbref', canonicalField: 'height', value: 188 }),
  ]
  const snapshot = JSON.stringify(input)
  detector.detect('31826', input)
  expect(JSON.stringify(input)).toBe(snapshot)
})

test('single-provider observations produce no conflict', () => {
  const report = detector.detect('31826', [
    obs({ id: 'a', provider: 'sofascore', canonicalField: 'height', value: 196 }),
    obs({ id: 'c', provider: 'sofascore', canonicalField: 'weight', value: 90 }),
  ])
  expect(report.summary.total).toBe(0)
})

test('valuesEquivalent and severityFor helpers', () => {
  expect(valuesEquivalent(196, 196)).toBe(true)
  expect(valuesEquivalent('left', 'Left Foot')).toBe(true)
  expect(valuesEquivalent(196, 188)).toBe(false)
  expect(severityFor(196, 195)).toBe('MINOR')
  expect(severityFor(196, 170)).toBe('MAJOR')
  expect(severityFor('left', 'right')).toBe('MAJOR')
})

test('resolveConflict returns undefined for empty input', () => {
  expect(resolveConflict([])).toBeUndefined()
})

test('MemoryObservationStore.getByPlayerId returns observations for a player', async () => {
  const store = new MemoryObservationStore()
  await store.saveMany([
    obs({ id: 'a', provider: 'sofascore', canonicalPlayerId: '31826', canonicalField: 'height', value: 196 }),
    obs({ id: 'b', provider: 'sofascore', canonicalPlayerId: '31827', canonicalField: 'height', value: 187 }),
  ])
  const for31826 = await store.getByPlayerId('31826')
  expect(for31826).toHaveLength(1)
  expect(for31826[0].id).toBe('a')
})
