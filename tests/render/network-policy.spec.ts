import { test, expect } from '@playwright/test'
import { validateNavigationUrl } from '../../src/lib/render/network-policy'

const TRUSTED_ORIGIN = 'http://127.0.0.1:3000'

test('validateNavigationUrl accepts valid report path', () => {
  const url = validateNavigationUrl(`${TRUSTED_ORIGIN}/reports/abc123`, TRUSTED_ORIGIN)
  expect(url).toBe(`${TRUSTED_ORIGIN}/reports/abc123`)
})

test('validateNavigationUrl rejects mismatched origin', () => {
  expect(() =>
    validateNavigationUrl('http://evil.com/reports/abc123', TRUSTED_ORIGIN),
  ).toThrow('navigation_origin_mismatch')
})

test('validateNavigationUrl rejects wrong path prefix', () => {
  expect(() =>
    validateNavigationUrl(`${TRUSTED_ORIGIN}/api/abc123`, TRUSTED_ORIGIN),
  ).toThrow('navigation_path_invalid')
})

test('validateNavigationUrl rejects https when expecting http', () => {
  expect(() =>
    validateNavigationUrl('https://127.0.0.1:3000/reports/abc123', TRUSTED_ORIGIN),
  ).toThrow('navigation_origin_mismatch')
})
