import { test, expect } from '@playwright/test'
import { validateResponseSize, SIZE_LIMITS } from '../../src/lib/render/response-size-validator'

test('accepts PDF within limit', () => {
  const buf = Buffer.alloc(SIZE_LIMITS.PDF)
  const result = validateResponseSize(buf, 'pdf')
  expect(result.ok).toBe(true)
})

test('rejects PDF over limit', () => {
  const buf = Buffer.alloc(SIZE_LIMITS.PDF + 1)
  const result = validateResponseSize(buf, 'pdf')
  expect(result.ok).toBe(false)
  if (!result.ok) {
    expect(result.error).toBe('response_too_large')
    expect(result.status).toBe(413)
  }
})

test('accepts PNG within limit', () => {
  const buf = Buffer.alloc(SIZE_LIMITS.PNG)
  const result = validateResponseSize(buf, 'png')
  expect(result.ok).toBe(true)
})

test('rejects PNG over limit', () => {
  const buf = Buffer.alloc(SIZE_LIMITS.PNG + 1)
  const result = validateResponseSize(buf, 'png')
  expect(result.ok).toBe(false)
  if (!result.ok) expect(result.error).toBe('response_too_large')
})
