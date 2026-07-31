import { test, expect } from '@playwright/test'
import { checkConformance } from './harness'
import type { ConformanceReport } from './harness'
import { negativeControlSubject } from './negative-control'

let report: ConformanceReport | null = null

test.beforeAll(async () => {
  report = await checkConformance(negativeControlSubject)
})

test('S8.7 conformance: the suite rejects a non-conforming adapter', () => {
  const r = report!
  expect(r.verdict).toBe('FAIL')

  const failedIds = r.sections.flatMap((s) => s.behaviors).filter((b) => !b.pass).map((b) => b.id)

  for (const id of ['B1', 'B2', 'B4', 'B5', 'B6', 'B7', 'B12']) {
    expect(failedIds, `behavior ${id} must be detected as non-conforming`).toContain(id)
  }
  expect(failedIds.length).toBeGreaterThanOrEqual(7)
})

test('S8.7 conformance: adapter contract violations are reported with detail', () => {
  const r = report!
  const b1 = r.sections.flatMap((s) => s.behaviors).find((b) => b.id === 'B1')
  expect(b1?.pass).toBe(false)
  expect(b1?.detail).toContain('badprovider')
  const b2 = r.sections.flatMap((s) => s.behaviors).find((b) => b.id === 'B2')
  expect(b2?.pass).toBe(false)
})
