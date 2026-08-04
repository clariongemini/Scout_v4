import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { writeEvidenceJson, resolveEvidenceOutput } from './evidence'
import {
  PROVIDER_ROLES,
  roleFor,
  FIELD_FAMILY_COVERAGE,
  coverageFor,
  classifyVerificationCoverage,
  FIELD_AUTHORITY_POLICIES,
  authorityPolicyFor,
  canEmitFieldValue,
  evaluateDegradedMode,
  buildPublicationTransparency,
  evaluatePublicationRules,
  FIELD_FAMILIES,
} from '@/lib/providers/portfolio'
import {
  NEGATIVE_CONTROL_FIXTURE,
  auditNegativeControlFixture,
  negativeControlRejects,
  validateFixtureShape,
} from '@/lib/providers/portfolio/negative-control'
import type { FieldFamily, PortfolioProvider } from '@/lib/providers/portfolio'
import type { PublicationInput } from '@/lib/providers/portfolio/publication'

const S10_7_RUNTIME = resolveEvidenceOutput({ mode: 'runtime', checkpoint: 's10.7' })
const S10_7_EVIDENCE = join(process.cwd(), '.opencode', 'evidence', 's10', 's10-7')

// ── Phase 1: provider role taxonomy ─────────────────────────────────────────

test('S10.7 roles: every portfolio provider has exactly the seeded role', () => {
  const expected: Record<string, string> = {
    SOFASCORE: 'PRIMARY_BROAD_PROVIDER',
    STATSBOMB: 'OPEN_EVENT_REFERENCE',
    OPENFOOTBALL: 'OPEN_IDENTITY_REFERENCE',
    FOTMOB: 'MANUAL_REVIEW_REFERENCE',
    UNDERSTAT: 'MANUAL_REVIEW_REFERENCE',
    TRANSFERMARKT: 'MANUAL_REVIEW_REFERENCE',
    CAPOLOGY: 'MANUAL_REVIEW_REFERENCE',
    API_FOOTBALL: 'DEFERRED_CREDENTIAL_PROVIDER',
    FOOTBALL_DATA_ORG: 'DOCUMENTED_INACTIVE_PROVIDER',
    OPTA: 'DISABLED',
    WYSCOUT: 'DISABLED',
  }
  for (const [provider, role] of Object.entries(expected)) {
    expect(roleFor(provider as PortfolioProvider)).toBe(role)
  }
  expect(PROVIDER_ROLES).toHaveLength(Object.keys(expected).length + 1) // + MANUAL
})

test('S10.7 roles: a role never grants automation the compliance gate denies', () => {
  // FotMob / Understat / Transfermarkt / Capology are MANUAL_REVIEW_REFERENCE
  // but the S10.1 gate forbids their automated ingestion; roles are descriptive.
  for (const provider of ['FOTMOB', 'UNDERSTAT', 'TRANSFERMARKT', 'CAPOLOGY'] as PortfolioProvider[]) {
    const coverage = FIELD_FAMILY_COVERAGE.filter((c) => c.provider === provider)
    expect(coverage.every((c) => c.automationEligibility === 'PROHIBITED')).toBe(true)
  }
})

// ── Phase 2: field-family coverage ──────────────────────────────────────────

test('S10.7 coverage: 240 rows, all families present for all providers', () => {
  expect(FIELD_FAMILY_COVERAGE).toHaveLength(240)
  const providers = new Set(FIELD_FAMILY_COVERAGE.map((c) => c.provider))
  expect(providers.size).toBe(12)
  for (const provider of providers) {
    const families = FIELD_FAMILY_COVERAGE.filter((c) => c.provider === provider).map((c) => c.fieldFamily)
    expect([...families].sort()).toEqual([...FIELD_FAMILIES].sort())
  }
})

test('S10.7 coverage: every row uses only allowed status vocabulary', () => {
  const allowed = new Set([
    'VERIFIED_AUTOMATED',
    'VERIFIED_CONDITIONAL',
    'VERIFIED_MANUAL_ONLY',
    'DOCUMENTED_ONLY',
    'NOT_VERIFIED',
    'NOT_AVAILABLE',
    'PROHIBITED',
    'OUT_OF_SCOPE',
  ])
  for (const row of FIELD_FAMILY_COVERAGE) {
    expect(allowed.has(row.coverageStatus), `${row.provider}/${row.fieldFamily}`).toBe(true)
  }
})

test('S10.7 coverage: Sofascore-only remains SINGLE_SOURCE_ONLY', () => {
  const decision = classifyVerificationCoverage('PERFORMANCE_AGGREGATES', [{ provider: 'SOFASCORE' }])
  expect(decision.coverage).toBe('SINGLE_SOURCE_ONLY')
})

test('S10.7 coverage: StatsBomb affects event fields only', () => {
  const event = classifyVerificationCoverage('MATCH_EVENTS', [{ provider: 'SOFASCORE' }, { provider: 'STATSBOMB' }])
  expect(event.coverage).toBe('SINGLE_SOURCE_WITH_OPEN_REFERENCE')
  // StatsBomb must NOT populate current club / salary / contract.
  expect(coverageFor('STATSBOMB', 'CURRENT_CLUB').coverageStatus).toBe('NOT_AVAILABLE')
  expect(coverageFor('STATSBOMB', 'SALARY').coverageStatus).toBe('NOT_AVAILABLE')
  expect(coverageFor('STATSBOMB', 'CONTRACT').coverageStatus).toBe('NOT_AVAILABLE')
})

test('S10.7 coverage: OpenFootball affects identity/team fields only', () => {
  const identity = classifyVerificationCoverage('IDENTITY', [{ provider: 'SOFASCORE' }, { provider: 'OPENFOOTBALL' }])
  expect(identity.coverage).toBe('SINGLE_SOURCE_WITH_OPEN_REFERENCE')
  // OpenFootball must NOT populate xG, salary or performance aggregates.
  expect(coverageFor('OPENFOOTBALL', 'EXPECTED_METRICS').coverageStatus).toBe('NOT_AVAILABLE')
  expect(coverageFor('OPENFOOTBALL', 'SALARY').coverageStatus).toBe('NOT_AVAILABLE')
  expect(coverageFor('OPENFOOTBALL', 'PERFORMANCE_AGGREGATES').coverageStatus).toBe('NOT_AVAILABLE')
})

test('S10.7 coverage: FotMob cannot be automatically invoked', () => {
  expect(coverageFor('FOTMOB', 'IDENTITY').automationEligibility).toBe('PROHIBITED')
  expect(coverageFor('FOTMOB', 'IDENTITY').coverageStatus).toBe('VERIFIED_MANUAL_ONLY')
})

test('S10.7 coverage: Understat cannot be automatically invoked', () => {
  for (const family of FIELD_FAMILIES) {
    expect(coverageFor('UNDERSTAT', family).coverageStatus).toBe('PROHIBITED')
  }
})

test('S10.7 coverage: Transfermarkt zero-evidence status remains NOT_VERIFIED', () => {
  for (const family of FIELD_FAMILIES) {
    expect(coverageFor('TRANSFERMARKT', family).coverageStatus).toBe('NOT_VERIFIED')
  }
})

test('S10.7 coverage: Capology zero-evidence status remains NOT_VERIFIED', () => {
  for (const family of FIELD_FAMILIES) {
    expect(coverageFor('CAPOLOGY', family).coverageStatus).toBe('NOT_VERIFIED')
  }
})

test('S10.7 coverage: manual unsourced vote weight is 0', () => {
  const manual = coverageFor('MANUAL', 'CURRENT_CLUB')
  expect(manual.confidenceEligibility).toBe('NO_INCREASE')
  const decision = classifyVerificationCoverage('CURRENT_CLUB', [{ provider: 'MANUAL' }])
  expect(decision.coverage).toBe('MANUAL_REVIEW_REQUIRED')
})

test('S10.7 coverage: documented-only providers cannot emit observations', () => {
  expect(coverageFor('API_FOOTBALL', 'IDENTITY').automationEligibility).toBe('INELIGIBLE')
  const decision = classifyVerificationCoverage('IDENTITY', [{ provider: 'API_FOOTBALL' }])
  expect(decision.coverage).toBe('INSUFFICIENT')
})

test('S10.7 coverage: unknown independence does not increase confidence', () => {
  const statsbomb = classifyVerificationCoverage('MATCH_EVENTS', [{ provider: 'SOFASCORE' }, { provider: 'STATSBOMB' }])
  expect(statsbomb.coverage).toBe('SINGLE_SOURCE_WITH_OPEN_REFERENCE')
  const proven = classifyVerificationCoverage('MATCH_EVENTS', [
    { provider: 'SOFASCORE' },
    { provider: 'STATSBOMB', independenceProven: true },
  ])
  expect(proven.coverage).toBe('MULTI_SOURCE_INDEPENDENT')
})

test('S10.7 coverage: cross-check TS table equals derived evidence file', () => {
  const doc = JSON.parse(readFileSync(join(S10_7_EVIDENCE, 'field-family-coverage.json'), 'utf-8')) as {
    rows: Array<{ provider: string; fieldFamily: string; coverageStatus: string }>
  }
  expect(doc.rows.length).toBe(240)
  for (const row of FIELD_FAMILY_COVERAGE) {
    const ev = doc.rows.find((r) => r.provider === row.provider && r.fieldFamily === row.fieldFamily)
    expect(ev, `${row.provider}/${row.fieldFamily} missing from evidence`).toBeDefined()
    expect(ev!.coverageStatus).toBe(row.coverageStatus)
  }
})

// ── Phase 4: field authority policy ─────────────────────────────────────────

test('S10.7 authority: policies declared for the six core families', () => {
  const families = FIELD_AUTHORITY_POLICIES.map((p) => p.fieldFamily)
  for (const f of ['IDENTITY', 'MATCH_EVENTS', 'PERFORMANCE_AGGREGATES', 'TRANSFERS', 'CONTRACT', 'MARKET_VALUE', 'SALARY']) {
    expect(families).toContain(f)
  }
})

test('S10.7 authority: Transfermarkt/Capology authority slots exist but cannot emit values', () => {
  expect(authorityPolicyFor('TRANSFERS')?.authorityOrder).toContain('REPLAYED_TRANSFERMARKT_REFERENCE')
  expect(authorityPolicyFor('MARKET_VALUE')?.authorityOrder).toContain('CAPOLOGY_VERIFIED')
  expect(canEmitFieldValue('TRANSFERS', 'REPLAYED_TRANSFERMARKT_REFERENCE')).toBe(false)
  expect(canEmitFieldValue('MARKET_VALUE', 'CAPOLOGY_ESTIMATED')).toBe(false)
  expect(canEmitFieldValue('SALARY', 'TRANSFERMARKT_REFERENCE')).toBe(false)
})

test('S10.7 authority: official disclosure outranks estimated sources', () => {
  const mv = authorityPolicyFor('MARKET_VALUE')!
  expect(mv.authorityOrder.indexOf('OFFICIAL_OR_REGULATORY_DISCLOSURE')).toBeLessThan(
    mv.authorityOrder.indexOf('CAPOLOGY_ESTIMATED'),
  )
  expect(canEmitFieldValue('MARKET_VALUE', 'OFFICIAL_OR_REGULATORY_DISCLOSURE')).toBe(true)
})

// ── Phase 5: degraded mode ──────────────────────────────────────────────────

test('S10.7 degraded: stale Sofascore uses stored data only, never fabricates', () => {
  const result = evaluateDegradedMode('D2', 'stale cached Sofascore', {
    primaryStatus: 'STALE',
    openEventReferenceAvailable: false,
    openIdentityReferenceAvailable: false,
    financialDataMissing: false,
    manualCitedTransferContractAvailable: false,
  })
  expect(result.primaryStatus).toBe('STALE')
  expect(result.staleFieldFamilies).toContain('PERFORMANCE_AGGREGATES')
  expect(result.limitations.some((l) => l.includes('never fabricated'))).toBe(true)
})

test('S10.7 degraded: missing financial fields produce limitations, not invented values', () => {
  const result = evaluateDegradedMode('D6', 'financial data missing', {
    primaryStatus: 'FRESH',
    openEventReferenceAvailable: false,
    openIdentityReferenceAvailable: false,
    financialDataMissing: true,
    manualCitedTransferContractAvailable: false,
  })
  expect(result.unavailableFieldFamilies).toContain('MARKET_VALUE')
  expect(result.unavailableFieldFamilies).toContain('SALARY')
  expect(result.limitations.some((l) => l.includes('UNAVAILABLE'))).toBe(true)
})

test('S10.7 degraded: required identity gaps block publication', () => {
  const result = evaluateDegradedMode('D5', 'no usable broad source', {
    primaryStatus: 'UNAVAILABLE',
    openEventReferenceAvailable: false,
    openIdentityReferenceAvailable: false,
    financialDataMissing: true,
    manualCitedTransferContractAvailable: false,
  })
  expect(result.publicationBlocked).toBe(true)
  expect(result.blockingReasons.some((r) => r.includes('Mandatory'))).toBe(true)
})

test('S10.7 degraded: StatsBomb supplies covered event fields only when Sofascore is down', () => {
  const result = evaluateDegradedMode('D3', 'Sofascore unavailable + StatsBomb event reference', {
    primaryStatus: 'UNAVAILABLE',
    openEventReferenceAvailable: true,
    openIdentityReferenceAvailable: false,
    financialDataMissing: true,
    manualCitedTransferContractAvailable: false,
  })
  expect(result.usableFieldFamilies).toContain('MATCH_EVENTS')
  expect(result.usableFieldFamilies).toContain('EXPECTED_METRICS')
  expect(result.unavailableFieldFamilies).toContain('SALARY')
})

test('S10.7 degraded: OpenFootball supplies identity/team fields only', () => {
  const result = evaluateDegradedMode('D4', 'Sofascore unavailable + OpenFootball identity reference', {
    primaryStatus: 'UNAVAILABLE',
    openEventReferenceAvailable: false,
    openIdentityReferenceAvailable: true,
    financialDataMissing: true,
    manualCitedTransferContractAvailable: false,
  })
  expect(result.usableFieldFamilies).toContain('IDENTITY')
  expect(result.usableFieldFamilies).toContain('TEAM')
  expect(result.unavailableFieldFamilies).toContain('MATCH_EVENTS')
})

test('S10.7 degraded: prohibited provider invocation attempt is recorded and never invoked', () => {
  const result = evaluateDegradedMode('D8', 'prohibited provider invocation attempt', {
    primaryStatus: 'FRESH',
    openEventReferenceAvailable: false,
    openIdentityReferenceAvailable: false,
    financialDataMissing: false,
    manualCitedTransferContractAvailable: false,
    prohibitedInvocationAttempts: ['FOTMOB', 'UNDERSTAT'],
  })
  expect(result.prohibitedSourceAttempts).toEqual(['FOTMOB', 'UNDERSTAT'])
  expect(result.publicationBlocked).toBe(true)
})

// ── Phases 6 + 7: publication transparency and rules ────────────────────────

function freshPublicationInput(): PublicationInput {
  return {
    verificationByFamily: Object.fromEntries(
      FIELD_FAMILIES.map((f) => [f, classifyVerificationCoverage(f, [{ provider: 'SOFASCORE' }])]),
    ) as Record<FieldFamily, ReturnType<typeof classifyVerificationCoverage>>,
    automatedSourceCount: 1,
    independentSourceCount: 0,
    openReferenceSourceCount: 0,
    manualReviewSourceCount: 0,
    unavailableFieldFamilies: [],
    documentedOnlyFieldFamilies: [],
  }
}

test('S10.7 publication: transparency exposes all required projection fields', () => {
  const transparency = buildPublicationTransparency(freshPublicationInput())
  expect(transparency.verificationCoverageByFieldFamily.PERFORMANCE_AGGREGATES).toBe('SINGLE_SOURCE_ONLY')
  expect(typeof transparency.automatedSourceCount).toBe('number')
  expect(typeof transparency.independentSourceCount).toBe('number')
  expect(typeof transparency.openReferenceSourceCount).toBe('number')
  expect(typeof transparency.manualReviewSourceCount).toBe('number')
  expect(Array.isArray(transparency.unavailableFieldFamilies)).toBe(true)
  expect(Array.isArray(transparency.staleFieldFamilies)).toBe(true)
  expect(Array.isArray(transparency.documentedOnlyFieldFamilies)).toBe(true)
  expect(Array.isArray(transparency.prohibitedSourceAttempts)).toBe(true)
  expect(Array.isArray(transparency.publicationLimitations)).toBe(true)
  expect(['READY', 'BLOCKED', 'WITH_LIMITATIONS']).toContain(transparency.publicationStatus)
  expect(Array.isArray(transparency.blockingReasons)).toBe(true)
})

test('S10.7 publication: a Sofascore-only report is not labelled multi-source', () => {
  const transparency = buildPublicationTransparency(freshPublicationInput())
  expect(transparency.publicationLimitations.some((l) => l.includes('SINGLE_SOURCE_ONLY'))).toBe(true)
  expect(transparency.publicationLimitations.some((l) => l.includes('NOT multi-source verified'))).toBe(false) // only 1 automated source
})

test('S10.7 publication: financial values with no verified evidence are unavailable, not zero', () => {
  const input = freshPublicationInput()
  input.unavailableFieldFamilies = ['MARKET_VALUE', 'SALARY']
  const transparency = buildPublicationTransparency(input)
  expect(transparency.publicationLimitations.some((l) => l.includes('UNAVAILABLE'))).toBe(true)
})

test('S10.7 publication: prohibited source attempts block publication', () => {
  const input = freshPublicationInput()
  input.prohibitedSourceAttempts = ['FOTMOB']
  const transparency = buildPublicationTransparency(input)
  expect(transparency.publicationStatus).toBe('BLOCKED')
  expect(transparency.blockingReasons.some((r) => r.includes('Prohibited'))).toBe(true)
})

test('S10.7 publication: missing mandatory identity fields block publication', () => {
  const result = evaluatePublicationRules({
    verificationCoverageByFieldFamily: Object.fromEntries(
      FIELD_FAMILIES.map((f) => [f, 'INSUFFICIENT' as const]),
    ) as Record<FieldFamily, never>,
    automatedSourceCount: 0,
    independentSourceCount: 0,
    openReferenceSourceCount: 0,
    manualReviewSourceCount: 0,
    unavailableFieldFamilies: ['IDENTITY', 'POSITION', 'CURRENT_CLUB'],
    staleFieldFamilies: [],
    documentedOnlyFieldFamilies: [],
    prohibitedSourceAttempts: [],
  })
  expect(result.publicationStatus).toBe('BLOCKED')
  expect(result.blockingReasons.some((r) => r.includes('Mandatory'))).toBe(true)
})

// ── Phase 8: negative control ───────────────────────────────────────────────

test('S10.7 negative control: the deliberately incorrect portfolio is rejected', () => {
  const result = negativeControlRejects()
  expect(result.rejected).toBe(true)
  expect(result.violations.some((v) => v.includes('FOTMOB'))).toBe(true)
  expect(result.violations.some((v) => v.includes('CAPOLOGY'))).toBe(true)
  expect(result.violations.some((v) => v.includes('independent'))).toBe(true)
})

test('S10.7 negative control: fixture is well-formed and all three wrong claims are caught', () => {
  expect(validateFixtureShape(NEGATIVE_CONTROL_FIXTURE)).toBe(true)
  const result = auditNegativeControlFixture(NEGATIVE_CONTROL_FIXTURE)
  expect(result.violations.length).toBeGreaterThanOrEqual(3)
})

// ── evidence ────────────────────────────────────────────────────────────────

test('S10.7 evidence: writes runtime evidence manifest to .opencode/runtime-evidence/s10.7', () => {
  const runtime = {
    suite: 'S10',
    phase: 'S10.7 Provider Portfolio Finalization',
    generatedAt: new Date().toISOString(),
    providerRoles: PROVIDER_ROLES.map((r) => ({ provider: r.provider, role: r.role })),
    coverageRows: FIELD_FAMILY_COVERAGE.length,
    negativeControlRejected: negativeControlRejects().rejected,
  }
  const written = writeEvidenceJson(S10_7_RUNTIME, 'portfolio-runtime.json', runtime)
  expect(written.sha256).toMatch(/^[0-9a-f]{64}$/)
})
