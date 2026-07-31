import { test, expect } from '@playwright/test'
import { createObservation, createUnmappedObservation } from '../../src/lib/providers/core/observation'
import { ProviderError } from '../../src/lib/providers/core/provider-error'

const BASE = {
  ingestionRunId: 'run-001',
  canonicalPlayerId: 'player-31828',
  provider: 'sofascore' as const,
  providerPlayerId: '824509',
  canonicalField: 'goals' as const,
  value: 15,
  valueType: 'number' as const,
  fetchedAt: '2026-07-30T12:00:00.000Z',
  rawPayloadRef: 'run-001/payload-1',
  normalizationVersion: '1.0',
}

test('valid observation creation', () => {
  const obs = createObservation(BASE)
  expect(obs.observationId).toBeTruthy()
  expect(obs.ingestionRunId).toBe('run-001')
  expect(obs.canonicalPlayerId).toBe('player-31828')
  expect(obs.provider).toBe('sofascore')
  expect(obs.providerPlayerId).toBe('824509')
  expect(obs.canonicalField).toBe('goals')
  expect(obs.value).toBe(15)
  expect(obs.valueType).toBe('number')
  expect(obs.status).toBe('VALID')
  expect(obs.confidence).toBe(1.0)
  expect(obs.rawPayloadRef).toBe('run-001/payload-1')
})

test('observation is immutable', () => {
  const obs = createObservation(BASE)
  expect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(obs as any).value = 99
  }).toThrow()
})

test('observation confidence must be between 0 and 1', () => {
  expect(() => createObservation({ ...BASE, confidence: -0.1 })).toThrow(ProviderError)
  expect(() => createObservation({ ...BASE, confidence: 1.5 })).toThrow(ProviderError)
  expect(() => createObservation({ ...BASE, confidence: NaN })).toThrow(ProviderError)
})

test('observation accepts valid confidence range', () => {
  const obs = createObservation({ ...BASE, confidence: 0.75 })
  expect(obs.confidence).toBe(0.75)
})

test('observation rejects invalid fetchedAt', () => {
  expect(() => createObservation({ ...BASE, fetchedAt: 'not-a-date' })).toThrow(ProviderError)
})

test('observation rejects invalid observedAt', () => {
  expect(() => createObservation({ ...BASE, observedAt: 'also-invalid' })).toThrow(ProviderError)
})

test('observation rejects empty rawPayloadRef', () => {
  expect(() => createObservation({ ...BASE, rawPayloadRef: '' })).toThrow(ProviderError)
})

test('observation rejects empty ingestionRunId', () => {
  expect(() => createObservation({ ...BASE, ingestionRunId: '' })).toThrow(ProviderError)
})

test('observation rejects empty canonicalPlayerId', () => {
  expect(() => createObservation({ ...BASE, canonicalPlayerId: '' })).toThrow(ProviderError)
})

test('observation with validation issues becomes INVALID', () => {
  const obs = createObservation({
    ...BASE,
    validationIssues: [{ code: 'FIELD_MISMATCH', message: 'Expected number, got string' }],
  })
  expect(obs.status).toBe('INVALID')
  expect(obs.validationIssues).toHaveLength(1)
  expect(obs.validationIssues![0].code).toBe('FIELD_MISMATCH')
})

test('INVALID observation validationIssues are frozen', () => {
  const obs = createObservation({
    ...BASE,
    validationIssues: [{ code: 'X', message: 'test' }],
  })
  expect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (obs.validationIssues as any).push({ code: 'Y', message: 'new' })
  }).toThrow()
})

test('unmapped observation creation', () => {
  const unmapped = createUnmappedObservation({
    ingestionRunId: 'run-001',
    provider: 'sofascore',
    providerPlayerId: 'unknown-999',
    fetchedAt: '2026-07-30T12:00:00.000Z',
  })
  expect(unmapped.reason).toBe('IDENTITY_MAPPING_REQUIRED')
  expect(unmapped.provider).toBe('sofascore')
  expect(unmapped.providerPlayerId).toBe('unknown-999')
})

test('UNAVAILABLE status not produced by createObservation', () => {
  const obs = createObservation(BASE)
  expect(obs.status).toBe('VALID')
})

test('metadata is optional and frozen', () => {
  const obs = createObservation({ ...BASE, metadata: { someKey: 'value', nested: { a: 1 } } })
  expect(obs.metadata).toBeTruthy()
  expect(obs.metadata!.someKey).toBe('value')
  expect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(obs.metadata as any).newKey = 'new'
  }).toThrow()
})

test('observation uses observedAt when provided', () => {
  const obs = createObservation({ ...BASE, observedAt: '2026-07-29T10:00:00.000Z' })
  expect(obs.observedAt).toBe('2026-07-29T10:00:00.000Z')
})

test('valueType distinguishes types', () => {
  const strObs = createObservation({ ...BASE, canonicalField: 'club', value: 'Galatasaray', valueType: 'string' })
  expect(strObs.valueType).toBe('string')
  const numObs = createObservation({ ...BASE, value: 42, valueType: 'number' })
  expect(numObs.valueType).toBe('number')
})

test('ingestionRunId links back to run', () => {
  const obs1 = createObservation({ ...BASE, ingestionRunId: 'run-a' })
  const obs2 = createObservation({ ...BASE, ingestionRunId: 'run-b' })
  expect(obs1.ingestionRunId).toBe('run-a')
  expect(obs2.ingestionRunId).toBe('run-b')
})
