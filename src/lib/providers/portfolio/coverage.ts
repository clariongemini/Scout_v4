// ═══════════════════════════════════════════════════════════════════════════
// S10.7 Phase 2 — field-family coverage model.
//
// Every cell below is derived from the committed S10.6.1 matrix
// (`.opencode/evidence/s10/s10-6-1/provider-field-coverage-matrix.json`) by
// `scripts/evidence/s10-7/generate_coverage.py`. This table MUST match
// `.opencode/evidence/s10/s10-7/field-family-coverage.json`; the conformance
// spec cross-checks them. Do not infer new coverage from provider reputation.
// ═══════════════════════════════════════════════════════════════════════════

import type {
  AutomationEligibility,
  ConfidenceEligibility,
  ConflictEligibility,
  FieldCoverageStatus,
  FieldFamily,
  FieldFamilyCoverage,
  PortfolioProvider,
} from './portfolio-types'
import { FIELD_FAMILIES } from './portfolio-types'

export const S10_6_1_MATRIX_REF = '.opencode/evidence/s10/s10-6-1/provider-field-coverage-matrix.json'

// provider -> family -> coverageStatus
const COVERAGE_TABLE: Record<PortfolioProvider, Partial<Record<FieldFamily, FieldCoverageStatus>>> = {
  SOFASCORE: {
    IDENTITY: 'VERIFIED_AUTOMATED',
    PHYSICAL_PROFILE: 'VERIFIED_AUTOMATED',
    CURRENT_CLUB: 'VERIFIED_AUTOMATED',
    POSITION: 'VERIFIED_AUTOMATED',
    PERFORMANCE_AGGREGATES: 'VERIFIED_CONDITIONAL',
    MATCH_EVENTS: 'VERIFIED_AUTOMATED',
    EXPECTED_METRICS: 'VERIFIED_CONDITIONAL',
    PASSING: 'VERIFIED_AUTOMATED',
    DEFENDING: 'VERIFIED_AUTOMATED',
    GOALKEEPING: 'VERIFIED_AUTOMATED',
    TRANSFERS: 'NOT_AVAILABLE',
    CONTRACT: 'NOT_AVAILABLE',
    MARKET_VALUE: 'VERIFIED_CONDITIONAL',
    SALARY: 'NOT_AVAILABLE',
    INJURY: 'NOT_AVAILABLE',
    CAREER_HISTORY: 'VERIFIED_CONDITIONAL',
    LINEUP: 'VERIFIED_AUTOMATED',
    TEAM: 'VERIFIED_AUTOMATED',
    COMPETITION: 'VERIFIED_AUTOMATED',
    MATCH_RESULT: 'VERIFIED_AUTOMATED',
  },
  STATSBOMB: {
    IDENTITY: 'VERIFIED_CONDITIONAL',
    POSITION: 'VERIFIED_CONDITIONAL',
    MATCH_EVENTS: 'VERIFIED_AUTOMATED',
    EXPECTED_METRICS: 'VERIFIED_AUTOMATED',
    PASSING: 'VERIFIED_AUTOMATED',
    DEFENDING: 'VERIFIED_AUTOMATED',
    GOALKEEPING: 'VERIFIED_AUTOMATED',
    LINEUP: 'VERIFIED_AUTOMATED',
  },
  OPENFOOTBALL: {
    IDENTITY: 'VERIFIED_AUTOMATED',
    PHYSICAL_PROFILE: 'VERIFIED_AUTOMATED',
    TEAM: 'VERIFIED_AUTOMATED',
    COMPETITION: 'VERIFIED_AUTOMATED',
    MATCH_RESULT: 'VERIFIED_AUTOMATED',
  },
  FOTMOB: {
    IDENTITY: 'VERIFIED_MANUAL_ONLY',
    PHYSICAL_PROFILE: 'VERIFIED_MANUAL_ONLY',
    CURRENT_CLUB: 'VERIFIED_MANUAL_ONLY',
    POSITION: 'VERIFIED_MANUAL_ONLY',
    PERFORMANCE_AGGREGATES: 'VERIFIED_MANUAL_ONLY',
    EXPECTED_METRICS: 'VERIFIED_MANUAL_ONLY',
    PASSING: 'VERIFIED_MANUAL_ONLY',
    GOALKEEPING: 'VERIFIED_MANUAL_ONLY',
    CONTRACT: 'VERIFIED_MANUAL_ONLY',
    MARKET_VALUE: 'VERIFIED_MANUAL_ONLY',
    CAREER_HISTORY: 'VERIFIED_MANUAL_ONLY',
  },
  UNDERSTAT: {
    IDENTITY: 'PROHIBITED',
    PHYSICAL_PROFILE: 'PROHIBITED',
    CURRENT_CLUB: 'PROHIBITED',
    POSITION: 'PROHIBITED',
    PERFORMANCE_AGGREGATES: 'PROHIBITED',
    MATCH_EVENTS: 'PROHIBITED',
    EXPECTED_METRICS: 'PROHIBITED',
    PASSING: 'PROHIBITED',
    DEFENDING: 'PROHIBITED',
    GOALKEEPING: 'PROHIBITED',
    TRANSFERS: 'PROHIBITED',
    CONTRACT: 'PROHIBITED',
    MARKET_VALUE: 'PROHIBITED',
    SALARY: 'PROHIBITED',
    INJURY: 'PROHIBITED',
    CAREER_HISTORY: 'PROHIBITED',
    LINEUP: 'PROHIBITED',
    TEAM: 'PROHIBITED',
    COMPETITION: 'PROHIBITED',
    MATCH_RESULT: 'PROHIBITED',
  },
  API_FOOTBALL: {
    IDENTITY: 'DOCUMENTED_ONLY',
    PHYSICAL_PROFILE: 'DOCUMENTED_ONLY',
    CURRENT_CLUB: 'DOCUMENTED_ONLY',
    POSITION: 'DOCUMENTED_ONLY',
    PERFORMANCE_AGGREGATES: 'DOCUMENTED_ONLY',
    MATCH_EVENTS: 'DOCUMENTED_ONLY',
    EXPECTED_METRICS: 'DOCUMENTED_ONLY',
    PASSING: 'DOCUMENTED_ONLY',
    DEFENDING: 'DOCUMENTED_ONLY',
    GOALKEEPING: 'NOT_VERIFIED',
    TRANSFERS: 'NOT_VERIFIED',
    CONTRACT: 'DOCUMENTED_ONLY',
    MARKET_VALUE: 'DOCUMENTED_ONLY',
    SALARY: 'NOT_VERIFIED',
    INJURY: 'DOCUMENTED_ONLY',
    CAREER_HISTORY: 'DOCUMENTED_ONLY',
    LINEUP: 'NOT_VERIFIED',
    TEAM: 'NOT_VERIFIED',
    COMPETITION: 'NOT_VERIFIED',
    MATCH_RESULT: 'NOT_VERIFIED',
  },
  FOOTBALL_DATA_ORG: {
    IDENTITY: 'NOT_VERIFIED',
    PHYSICAL_PROFILE: 'NOT_VERIFIED',
    CURRENT_CLUB: 'NOT_VERIFIED',
    POSITION: 'NOT_VERIFIED',
    PERFORMANCE_AGGREGATES: 'NOT_VERIFIED',
    MATCH_EVENTS: 'NOT_VERIFIED',
    EXPECTED_METRICS: 'NOT_VERIFIED',
    PASSING: 'NOT_VERIFIED',
    DEFENDING: 'NOT_VERIFIED',
    GOALKEEPING: 'NOT_VERIFIED',
    TRANSFERS: 'NOT_VERIFIED',
    CONTRACT: 'NOT_VERIFIED',
    MARKET_VALUE: 'NOT_VERIFIED',
    SALARY: 'NOT_VERIFIED',
    INJURY: 'NOT_VERIFIED',
    CAREER_HISTORY: 'NOT_VERIFIED',
    LINEUP: 'DOCUMENTED_ONLY',
    TEAM: 'DOCUMENTED_ONLY',
    COMPETITION: 'DOCUMENTED_ONLY',
    MATCH_RESULT: 'DOCUMENTED_ONLY',
  },
  TRANSFERMARKT: {
    IDENTITY: 'NOT_VERIFIED',
    PHYSICAL_PROFILE: 'NOT_VERIFIED',
    CURRENT_CLUB: 'NOT_VERIFIED',
    POSITION: 'NOT_VERIFIED',
    PERFORMANCE_AGGREGATES: 'NOT_VERIFIED',
    MATCH_EVENTS: 'NOT_VERIFIED',
    EXPECTED_METRICS: 'NOT_VERIFIED',
    PASSING: 'NOT_VERIFIED',
    DEFENDING: 'NOT_VERIFIED',
    GOALKEEPING: 'NOT_VERIFIED',
    TRANSFERS: 'NOT_VERIFIED',
    CONTRACT: 'NOT_VERIFIED',
    MARKET_VALUE: 'NOT_VERIFIED',
    SALARY: 'NOT_VERIFIED',
    INJURY: 'NOT_VERIFIED',
    CAREER_HISTORY: 'NOT_VERIFIED',
    LINEUP: 'NOT_VERIFIED',
    TEAM: 'NOT_VERIFIED',
    COMPETITION: 'NOT_VERIFIED',
    MATCH_RESULT: 'NOT_VERIFIED',
  },
  CAPOLOGY: {
    IDENTITY: 'NOT_VERIFIED',
    PHYSICAL_PROFILE: 'NOT_VERIFIED',
    CURRENT_CLUB: 'NOT_VERIFIED',
    POSITION: 'NOT_VERIFIED',
    PERFORMANCE_AGGREGATES: 'NOT_VERIFIED',
    MATCH_EVENTS: 'NOT_VERIFIED',
    EXPECTED_METRICS: 'NOT_VERIFIED',
    PASSING: 'NOT_VERIFIED',
    DEFENDING: 'NOT_VERIFIED',
    GOALKEEPING: 'NOT_VERIFIED',
    TRANSFERS: 'NOT_VERIFIED',
    CONTRACT: 'NOT_VERIFIED',
    MARKET_VALUE: 'NOT_VERIFIED',
    SALARY: 'NOT_VERIFIED',
    INJURY: 'NOT_VERIFIED',
    CAREER_HISTORY: 'NOT_VERIFIED',
    LINEUP: 'NOT_VERIFIED',
    TEAM: 'NOT_VERIFIED',
    COMPETITION: 'NOT_VERIFIED',
    MATCH_RESULT: 'NOT_VERIFIED',
  },
  MANUAL: {
    IDENTITY: 'VERIFIED_CONDITIONAL',
    PHYSICAL_PROFILE: 'VERIFIED_CONDITIONAL',
    CURRENT_CLUB: 'VERIFIED_CONDITIONAL',
    POSITION: 'VERIFIED_CONDITIONAL',
    TRANSFERS: 'VERIFIED_CONDITIONAL',
    CONTRACT: 'VERIFIED_CONDITIONAL',
    MARKET_VALUE: 'VERIFIED_CONDITIONAL',
    SALARY: 'VERIFIED_CONDITIONAL',
    INJURY: 'VERIFIED_CONDITIONAL',
    CAREER_HISTORY: 'VERIFIED_CONDITIONAL',
  },
  OPTA: {},
  WYSCOUT: {},
}

const PROVIDER_ELIGIBILITY: Record<
  PortfolioProvider,
  { automation: AutomationEligibility; conflict: ConflictEligibility; confidence: ConfidenceEligibility; manual: boolean }
> = {
  SOFASCORE: { automation: 'ELIGIBLE_AUTOMATED', conflict: 'CAN_CONFLICT', confidence: 'CAN_INCREASE', manual: false },
  STATSBOMB: { automation: 'ELIGIBLE_AUTOMATED', conflict: 'CAN_CONFLICT', confidence: 'NO_INCREASE', manual: false },
  OPENFOOTBALL: { automation: 'ELIGIBLE_AUTOMATED', conflict: 'CAN_CONFLICT', confidence: 'NO_INCREASE', manual: false },
  FOTMOB: { automation: 'PROHIBITED', conflict: 'NOT_ELIGIBLE', confidence: 'NO_INCREASE', manual: true },
  UNDERSTAT: { automation: 'PROHIBITED', conflict: 'NOT_ELIGIBLE', confidence: 'NO_INCREASE', manual: true },
  TRANSFERMARKT: { automation: 'PROHIBITED', conflict: 'MANUAL_CONFLICT_ONLY', confidence: 'NO_INCREASE', manual: true },
  CAPOLOGY: { automation: 'PROHIBITED', conflict: 'MANUAL_CONFLICT_ONLY', confidence: 'NO_INCREASE', manual: true },
  API_FOOTBALL: { automation: 'INELIGIBLE', conflict: 'NOT_ELIGIBLE', confidence: 'NONE', manual: false },
  FOOTBALL_DATA_ORG: { automation: 'INELIGIBLE', conflict: 'NOT_ELIGIBLE', confidence: 'NONE', manual: false },
  OPTA: { automation: 'PROHIBITED', conflict: 'NOT_ELIGIBLE', confidence: 'NONE', manual: false },
  WYSCOUT: { automation: 'PROHIBITED', conflict: 'NOT_ELIGIBLE', confidence: 'NONE', manual: false },
  MANUAL: { automation: 'MANUAL_ONLY', conflict: 'MANUAL_CONFLICT_ONLY', confidence: 'NO_INCREASE', manual: true },
}

function evidenceStatusFor(coverage: FieldCoverageStatus): FieldFamilyCoverage['evidenceStatus'] {
  switch (coverage) {
    case 'VERIFIED_AUTOMATED':
    case 'VERIFIED_CONDITIONAL':
    case 'VERIFIED_MANUAL_ONLY':
      return 'VERIFIED'
    case 'DOCUMENTED_ONLY':
      return 'DOCUMENTED'
    case 'NOT_VERIFIED':
      return 'NOT_VERIFIED'
    default:
      return 'NONE'
  }
}

function limitationsFor(provider: PortfolioProvider, coverage: FieldCoverageStatus): string[] {
  switch (coverage) {
    case 'NOT_VERIFIED':
      return provider === 'TRANSFERMARKT' || provider === 'CAPOLOGY'
        ? ['Zero repository evidence (S10.6.1); values must NOT be emitted until replayable evidence exists']
        : ['No verified evidence for this family']
    case 'NOT_AVAILABLE':
      return ['No evidence-backed coverage']
    case 'PROHIBITED':
      return ['Provider is PROHIBITED for automated access; manual-review only']
    case 'OUT_OF_SCOPE':
      return ['Provider requires permission and is not usable in the current product']
    case 'DOCUMENTED_ONLY':
      return ['Documented capability only; no live verification; cannot emit observations']
    default:
      if (provider === 'STATSBOMB') return ['Open dataset event coverage only; independence unproven (weight 0)']
      if (provider === 'OPENFOOTBALL') return ['Open dataset identity/team/history coverage only; independence unproven (weight 0)']
      if (provider === 'FOTMOB') return ['Observed fields are manual-review evidence only; automated ingestion PROHIBITED']
      return []
  }
}

export function buildFieldFamilyCoverage(): FieldFamilyCoverage[] {
  const rows: FieldFamilyCoverage[] = []
  for (const provider of Object.keys(COVERAGE_TABLE) as PortfolioProvider[]) {
    const elig = PROVIDER_ELIGIBILITY[provider]
    for (const family of FIELD_FAMILIES) {
      const coverage =
        COVERAGE_TABLE[provider][family] ??
        (provider === 'OPTA' || provider === 'WYSCOUT' ? 'OUT_OF_SCOPE' : 'NOT_AVAILABLE')
      rows.push({
        provider,
        fieldFamily: family,
        coverageStatus: coverage,
        evidenceStatus: evidenceStatusFor(coverage),
        automationEligibility: elig.automation,
        conflictEligibility: elig.conflict,
        confidenceEligibility: elig.confidence,
        manualReviewRequired: elig.manual,
        sourceEvidenceRef: S10_6_1_MATRIX_REF,
        limitations: limitationsFor(provider, coverage),
      })
    }
  }
  return rows
}

export const FIELD_FAMILY_COVERAGE: readonly FieldFamilyCoverage[] = buildFieldFamilyCoverage()

export function coverageFor(provider: PortfolioProvider, family: FieldFamily): FieldFamilyCoverage {
  const row = FIELD_FAMILY_COVERAGE.find((r) => r.provider === provider && r.fieldFamily === family)
  if (!row) throw new Error(`No coverage defined for ${provider}/${family}`)
  return row
}
