import { test, expect } from '@playwright/test'
import { sign, verify } from '../../src/lib/render/auth/signature'

const SECRET = 'test-secret-123'
const INPUT = {
  timestamp: '1700000000000',
  nonce: 'test-nonce-001',
  idempotencyKey: '',
  rawBody: JSON.stringify({ reportId: 'abc', outputFormat: 'pdf' }),
}

test('sign produces deterministic output', () => {
  const s1 = sign(INPUT, SECRET)
  const s2 = sign(INPUT, SECRET)
  expect(s1).toBe(s2)
})

test('verify accepts valid signature', () => {
  const sig = sign(INPUT, SECRET)
  expect(verify(INPUT, SECRET, sig)).toBe(true)
})

test('verify rejects wrong signature', () => {
  expect(verify(INPUT, SECRET, 'invalid')).toBe(false)
})

test('verify rejects empty signature', () => {
  expect(verify(INPUT, SECRET, '')).toBe(false)
})

test('verify rejects wrong secret', () => {
  const sig = sign(INPUT, SECRET)
  expect(verify(INPUT, 'wrong-secret', sig)).toBe(false)
})

test('verify with different length signature returns false', () => {
  const sig = sign(INPUT, SECRET)
  expect(verify(INPUT, SECRET, sig + 'extra')).toBe(false)
})
