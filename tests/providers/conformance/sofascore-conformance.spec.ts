import { test, expect } from '@playwright/test'
import { checkConformance } from './harness'
import type { ConformanceReport } from './harness'
import { sofascoreConformanceSubject } from './sofascore-subject'
import { writeEvidenceJson, resolveEvidenceOutput } from './evidence'

let report: ConformanceReport | null = null

test.beforeAll(async () => {
  report = await checkConformance(sofascoreConformanceSubject)
})

const SECTION_TITLES: Record<number, string> = {
  1: 'Provider Adapter Contract',
  2: 'Observation & Provenance Conformance',
  3: 'Normalization Conformance',
  4: 'Storage Lifecycle Conformance',
  5: 'Retry / Freshness / Audit Conformance',
  6: 'Failure Isolation',
  7: 'Runtime Evidence Generation',
  8: 'Final S8 Independent Audit',
}

function section(n: number): ConformanceReport['sections'][number] {
  const s = report!.sections.find((x) => x.section === n)
  if (!s) throw new Error(`section ${n} missing from conformance report`)
  return s
}

test('S8.7 conformance: overall verdict is PASS for the Sofascore adapter', () => {
  const r = report!
  expect(r.verdict).toBe('PASS')
  expect(r.summary.failed).toBe(0)
  expect(r.sections).toHaveLength(8)
})

for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
  test(`S8.7 conformance: section ${n} (${SECTION_TITLES[n]}) passes`, () => {
    const s = section(n)
    expect(s.behaviors.length).toBeGreaterThan(0)
    for (const b of s.behaviors) {
      expect(b.pass, `${b.id} ${b.title}: ${b.detail}`).toBe(true)
    }
  })
}

test('S8.7 evidence: writes the conformance report as runtime evidence', () => {
  const written = writeEvidenceJson(resolveEvidenceOutput({ mode: 'runtime', checkpoint: 's8.7' }), 'conformance-report.json', report!)
  expect(written.sha256).toMatch(/^[0-9a-f]{64}$/)
  expect(written.sizeBytes).toBeGreaterThan(0)
})
