import { test, expect } from '@playwright/test'
import { writeEvidenceJson, resolveEvidenceOutput } from './evidence'
import { ProviderRegistry } from '@/lib/providers/registry/provider-registry'
import { DefaultComplianceGate, evaluateIndependence } from '@/lib/providers/registry/compliance-gate'
import { createDefaultRegistry } from '@/lib/providers/registry/seed-registry'
import type { ProviderRegistryEntry } from '@/lib/providers/registry/registry-types'

const S10_1_EVIDENCE_DIR = resolveEvidenceOutput({ mode: 'runtime', checkpoint: 's10.1' })
const REGISTRY = new ProviderRegistry(createDefaultRegistry())
const GATE = new DefaultComplianceGate()

function fotmobEntry(): ProviderRegistryEntry {
  return REGISTRY.require('fotmob')
}

test('S10.1 registry: all ProviderName values have an entry', () => {
  const expected = ['opta', 'wyscout', 'fbref', 'transfermarkt', 'fotmob', 'sofascore', 'manual']
  for (const p of expected) {
    expect(REGISTRY.has(p as never)).toBe(true)
  }
  expect(REGISTRY.all()).toHaveLength(expected.length)
})

test('S10.1 registry: FotMob is MANUAL_REVIEW_ONLY with PROHIBITED automation', () => {
  const e = fotmobEntry()
  expect(e.operationalStatus).toBe('MANUAL_REVIEW_ONLY')
  expect(e.automationPermission).toBe('PROHIBITED')
  expect(e.adapterImplementationAllowed).toBe(false)
  expect(e.independenceGroup).toBe('unknown')
  expect(e.independenceWeight).toBe(0)
  expect(e.upstreamProviderLabel).toBe('enet')
})

test('S10.1 compliance gate: technically reachable does not imply automated ingestion authorized', () => {
  const e = fotmobEntry()
  expect(e.technicalProbeStatus).toBe('PASS')
  const decision = GATE.canAutomateIngestion(e)
  expect(decision.allowed).toBe(false)
  expect(decision.reasons.some((r) => r.includes('PROHIBITED'))).toBe(true)
})

test('S10.1 compliance gate: PASS probe alone never authorizes automation', () => {
  const reachableButNotAuthorized: ProviderRegistryEntry = {
    ...fotmobEntry(),
    automationPermission: 'UNKNOWN',
    operationalStatus: 'PROBE_ONLY',
  }
  const decision = GATE.canAutomateIngestion(reachableButNotAuthorized)
  expect(decision.allowed).toBe(false)
  expect(decision.reasons.some((r) => r.includes('UNKNOWN'))).toBe(true)
})

test('S10.1 compliance gate: ACTIVE + ALLOWED + adapter allowed yields ALLOWED', () => {
  const decision = GATE.canAutomateIngestion(REGISTRY.require('sofascore'))
  expect(decision.allowed).toBe(true)
})

test('S10.1 compliance gate: assertAutomationAllowed throws for FotMob', () => {
  expect(() => GATE.assertAutomationAllowed('fotmob', fotmobEntry())).toThrow(/not permitted/)
})

test('S10.1 compliance gate: FotMob is NOT eligible as an independent source', () => {
  const decision = GATE.isEligibleIndependentSource(fotmobEntry(), 1)
  expect(decision.eligible).toBe(false)
  expect(decision.reasons.some((r) => r.includes('unknown'))).toBe(true)
})

test('S10.1 compliance gate: Sofascore is eligible as an independent source at weight 1', () => {
  const decision = GATE.isEligibleIndependentSource(REGISTRY.require('sofascore'), 1)
  expect(decision.eligible).toBe(true)
})

test('S10.1 compliance gate: MANUAL is not an implicit upstream source and gets weight 0', () => {
  const manual = REGISTRY.require('manual')
  expect(manual.independenceGroup).toBe('unknown')
  expect(manual.independenceWeight).toBe(0)
  expect(manual.independentSourceEligibility).toBe('conditional')
  const unsourced = GATE.isEligibleIndependentSource(manual, 0)
  expect(unsourced.eligible).toBe(false)
  expect(unsourced.reasons.some((r) => r.includes('MANUAL_UNSOURCED'))).toBe(true)
})

test('S10.1 compliance gate: MANUAL is independent only when a citation is attached', () => {
  const manual = REGISTRY.require('manual')
  const withCitation = evaluateIndependence(manual, 0, {
    citedPublisher: 'OFFICIAL_CLUB',
    citedSourceUrl: 'https://example.org/player',
    citedUpstreamProvider: 'OFFICIAL_CLUB',
  })
  expect(withCitation.eligible).toBe(true)
})

test('S10.1 compliance gate: pairwise independence requires distinct non-UNKNOWN groups', () => {
  const sofascore = REGISTRY.require('sofascore')
  const fotmob = REGISTRY.require('fotmob')
  const manual = REGISTRY.require('manual')
  expect(GATE.isIndependentPair(sofascore, fotmob).independent).toBe(false)
  expect(GATE.isIndependentPair(sofascore, manual).independent).toBe(false)
  const citedManual = GATE.isIndependentPair(sofascore, manual, {
    citedPublisher: 'OFFICIAL_CLUB',
    citedUpstreamProvider: 'OFFICIAL_CLUB',
  })
  expect(citedManual.independent).toBe(true)
})

test('S10.1 compliance gate: pairwise independence is group-based, not global', () => {
  const sofascore = REGISTRY.require('sofascore')
  const opta = REGISTRY.require('opta')
  const wyscout = REGISTRY.require('wyscout')
  expect(GATE.isIndependentPair(sofascore, opta).independent).toBe(true)
  expect(GATE.isIndependentPair(opta, wyscout).independent).toBe(false)
})

test('S10.1 evidence: writes registry + compliance report as runtime evidence', () => {
  const registrySnapshot = {
    suite: 'S10.1',
    phase: 'Provider Registry & Compliance Gate',
    generatedAt: new Date().toISOString(),
    head: '6100634858999dc42cec949ac50798e3a6e22d67',
    registry: REGISTRY.all().map((e) => ({
      provider: e.provider,
      operationalStatus: e.operationalStatus,
      automationPermission: e.automationPermission,
      technicalProbeStatus: e.technicalProbeStatus,
      adapterImplementationAllowed: e.adapterImplementationAllowed,
      independenceGroup: e.independenceGroup,
      independenceWeight: e.independenceWeight,
      independentSourceEligibility: e.independentSourceEligibility,
      reason: e.reason,
    })),
  }
  const complianceReport = {
    suite: 'S10.1',
    phase: 'Compliance Gate verdicts',
    generatedAt: new Date().toISOString(),
    gate: 'DefaultComplianceGate (technically reachable !== authorized for automated ingestion)',
    verdicts: REGISTRY.all().map((e) => ({
      provider: e.provider,
      automation: GATE.canAutomateIngestion(e),
      independentSource: GATE.isEligibleIndependentSource(e, 1),
      independentPairs: REGISTRY.all()
        .filter((o) => o.provider !== e.provider)
        .map((o) => GATE.isIndependentPair(e, o)),
    })),
  }
  const r1 = writeEvidenceJson(S10_1_EVIDENCE_DIR, 'registry-snapshot.json', registrySnapshot)
  const r2 = writeEvidenceJson(S10_1_EVIDENCE_DIR, 'compliance-gate.json', complianceReport)
  expect(r1.sha256).toMatch(/^[0-9a-f]{64}$/)
  expect(r2.sha256).toMatch(/^[0-9a-f]{64}$/)
})
