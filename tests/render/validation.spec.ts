import { test, expect } from '@playwright/test'
import { readBody, parseAndValidate, MAX_BODY_BYTES } from '../../src/lib/render/validate-request'

test('readBody accepts small payload', () => {
  const result = readBody(JSON.stringify({ reportId: 'abc', outputFormat: 'pdf' }))
  expect(result.ok).toBe(true)
})

test('readBody rejects oversized payload', () => {
  const large = 'x'.repeat(MAX_BODY_BYTES + 1)
  const result = readBody(large)
  expect(result.ok).toBe(false)
  if (!result.ok) {
    expect(result.error).toBe('payload_too_large')
    expect(result.status).toBe(413)
  }
})

test('parseAndValidate accepts valid request', () => {
  const result = parseAndValidate(JSON.stringify({ reportId: 'abc123', outputFormat: 'pdf' }))
  expect(result.ok).toBe(true)
  if (result.ok) {
    expect(result.data.reportId).toBe('abc123')
    expect(result.data.outputFormat).toBe('pdf')
  }
})

test('parseAndValidate defaults outputFormat to pdf', () => {
  const result = parseAndValidate(JSON.stringify({ reportId: 'abc' }))
  expect(result.ok).toBe(true)
  if (result.ok) {
    expect(result.data.outputFormat).toBe('pdf')
  }
})

test('parseAndValidate rejects malformed JSON', () => {
  const result = parseAndValidate('not json')
  expect(result.ok).toBe(false)
  if (!result.ok) expect(result.error).toBe('invalid_json')
})

test('parseAndValidate rejects array body', () => {
  const result = parseAndValidate('["a"]')
  expect(result.ok).toBe(false)
  if (!result.ok) expect(result.error).toBe('invalid_json')
})

test('parseAndValidate rejects null body', () => {
  const result = parseAndValidate('null')
  expect(result.ok).toBe(false)
  if (!result.ok) expect(result.error).toBe('invalid_json')
})

test('parseAndValidate rejects reportId with slashes', () => {
  const result = parseAndValidate(JSON.stringify({ reportId: '//evil.com' }))
  expect(result.ok).toBe(false)
})

test('parseAndValidate rejects reportId too long', () => {
  const result = parseAndValidate(JSON.stringify({ reportId: 'a'.repeat(65) }))
  expect(result.ok).toBe(false)
})

test('parseAndValidate rejects unknown fields', () => {
  const result = parseAndValidate(JSON.stringify({ reportId: 'abc', extraField: 'x' }))
  expect(result.ok).toBe(false)
})

test('parseAndValidate rejects non-object body', () => {
  const result = parseAndValidate('"string"')
  expect(result.ok).toBe(false)
})
