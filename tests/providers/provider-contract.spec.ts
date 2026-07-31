import { test, expect } from '@playwright/test'
import { UNSUPPORTED_CAPABILITY } from '../../src/lib/providers/core/provider'
import { ProviderError } from '../../src/lib/providers/core/provider-error'
import { createObservation } from '../../src/lib/providers/core/observation'
import { FieldRegistry } from '../../src/lib/providers/core/field-registry'
import type { ProviderCapability } from '../../src/types/provider'

test('ProviderCapability is a string union (extensible)', () => {
  const cap: ProviderCapability = 'PLAYER_IDENTITY'
  expect(cap).toBe('PLAYER_IDENTITY')
})

test('UNSUPPORTED_CAPABILITY is a symbol', () => {
  expect(typeof UNSUPPORTED_CAPABILITY).toBe('symbol')
})

test('ProviderError carries code and retryable flag', () => {
  const err = new ProviderError('RATE_LIMITED', 'Rate limited by provider', true, 5000)
  expect(err.code).toBe('RATE_LIMITED')
  expect(err.retryable).toBe(true)
  expect(err.retryAfterMs).toBe(5000)
  expect(err.message).toBe('Rate limited by provider')
  expect(err).toBeInstanceOf(Error)
})

test('ProviderError defaults to non-retryable', () => {
  const err = new ProviderError('UNSUPPORTED_CAPABILITY', 'Not supported')
  expect(err.retryable).toBe(false)
  expect(err.retryAfterMs).toBeUndefined()
})

test('createObservation interface works (basic contract)', () => {
  const obs = createObservation({
    ingestionRunId: 'run-001',
    canonicalPlayerId: 'player-31828',
    canonicalField: 'goals',
    value: 15,
    valueType: 'number',
    provider: 'sofascore',
    providerPlayerId: '12345',
    fetchedAt: '2026-07-30T12:00:00.000Z',
    rawPayloadRef: 'run-001/payload-1',
    normalizationVersion: '1.0',
  })
  expect(obs.observationId).toBeTruthy()
  expect(obs.canonicalField).toBe('goals')
  expect(obs.value).toBe(15)
  expect(obs.provider).toBe('sofascore')
  expect(obs.status).toBe('VALID')
  expect(obs.confidence).toBe(1.0)
  expect(obs.ingestionRunId).toBe('run-001')
  expect(obs.canonicalPlayerId).toBe('player-31828')
})

test('FieldRegistry registers and queries mappings', () => {
  const reg = new FieldRegistry()
  reg.register('goals', { provider: 'sofascore', rawKey: 'goal' })
  reg.register('goals', { provider: 'fbref', rawKey: 'Gls' })

  expect(reg.hasField('goals')).toBe(true)
  expect(reg.getProviders('shotsTotal')).toEqual([])
  expect(reg.getProviders('goals')).toEqual(['sofascore', 'fbref'])
  expect(reg.getRawKeys('goals')).toEqual(['goal', 'Gls'])
})

test('FieldRegistry returns empty for unregistered field', () => {
  const reg = new FieldRegistry()
  expect(reg.hasField('shotsOnTarget')).toBe(false)
  expect(reg.getProviders('shotsOnTarget')).toEqual([])
  expect(reg.getRawKeys('shotsOnTarget')).toEqual([])
})

test('FieldRegistry entries returns all registered fields', () => {
  const reg = new FieldRegistry()
  reg.register('goals', { provider: 'sofascore', rawKey: 'goal' })
  reg.register('assists', { provider: 'sofascore', rawKey: 'assist' })
  expect(reg.entries()).toHaveLength(2)
  expect(reg.allFields()).toContain('goals')
  expect(reg.allFields()).toContain('assists')
})
