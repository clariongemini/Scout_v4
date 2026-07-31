import { test, expect } from '@playwright/test'
import { buildCanonicalPayload, buildCanonicalPayloadHash } from '../../src/lib/render/auth/canonical-request'

const BASE_INPUT = {
  timestamp: '1700000000000',
  nonce: 'test-nonce-001',
  idempotencyKey: '',
  rawBody: JSON.stringify({ reportId: 'abc123', outputFormat: 'pdf' }),
}

test('builds deterministic payload format', () => {
  const payload = buildCanonicalPayload(BASE_INPUT)
  const lines = payload.split('\n')
  expect(lines).toHaveLength(7)
  expect(lines[0]).toBe('v1')
  expect(lines[1]).toBe('POST')
  expect(lines[2]).toBe('/api/render')
  expect(lines[3]).toBe('1700000000000')
  expect(lines[4]).toBe('test-nonce-001')
  expect(lines[5]).toBe('')
  expect(lines[6]).toBeTruthy()
})

test('consistent hash for same input', () => {
  const h1 = buildCanonicalPayloadHash(BASE_INPUT)
  const h2 = buildCanonicalPayloadHash(BASE_INPUT)
  expect(h1).toBe(h2)
})

test('hash changes with different nonce', () => {
  const h1 = buildCanonicalPayloadHash(BASE_INPUT)
  const h2 = buildCanonicalPayloadHash({ ...BASE_INPUT, nonce: 'different-nonce' })
  expect(h1).not.toBe(h2)
})

test('hash changes with different body', () => {
  const h1 = buildCanonicalPayloadHash(BASE_INPUT)
  const h2 = buildCanonicalPayloadHash({ ...BASE_INPUT, rawBody: '{}' })
  expect(h1).not.toBe(h2)
})
