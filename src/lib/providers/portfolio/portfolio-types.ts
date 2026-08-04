// ═══════════════════════════════════════════════════════════════════════════
// S10.7 Provider Portfolio — type definitions.
//
// This module is a coverage/verification layer. It does NOT add adapters,
// scrapers, or network calls. Every coverage fact is derived from the
// committed S10.6.1 evidence (`.opencode/evidence/s10/s10-6-1/`); nothing is
// inferred from provider reputation. Roles and coverage MUST NOT override the
// S10.1 compliance-gate decisions, and the S9 conflict engine is NOT modified.
// ═══════════════════════════════════════════════════════════════════════════

export type ProviderRole =
  | 'PRIMARY_BROAD_PROVIDER'
  | 'OPEN_EVENT_REFERENCE'
  | 'OPEN_IDENTITY_REFERENCE'
  | 'MANUAL_REVIEW_REFERENCE'
  | 'DOCUMENTED_INACTIVE_PROVIDER'
  | 'DEFERRED_CREDENTIAL_PROVIDER'
  | 'DISABLED'

export type PortfolioProvider =
  | 'SOFASCORE'
  | 'STATSBOMB'
  | 'OPENFOOTBALL'
  | 'FOTMOB'
  | 'UNDERSTAT'
  | 'TRANSFERMARKT'
  | 'CAPOLOGY'
  | 'API_FOOTBALL'
  | 'FOOTBALL_DATA_ORG'
  | 'OPTA'
  | 'WYSCOUT'
  | 'MANUAL'

export type FieldFamily =
  | 'IDENTITY'
  | 'PHYSICAL_PROFILE'
  | 'CURRENT_CLUB'
  | 'POSITION'
  | 'PERFORMANCE_AGGREGATES'
  | 'MATCH_EVENTS'
  | 'EXPECTED_METRICS'
  | 'PASSING'
  | 'DEFENDING'
  | 'GOALKEEPING'
  | 'TRANSFERS'
  | 'CONTRACT'
  | 'MARKET_VALUE'
  | 'SALARY'
  | 'INJURY'
  | 'CAREER_HISTORY'
  | 'LINEUP'
  | 'TEAM'
  | 'COMPETITION'
  | 'MATCH_RESULT'

export const FIELD_FAMILIES: readonly FieldFamily[] = [
  'IDENTITY',
  'PHYSICAL_PROFILE',
  'CURRENT_CLUB',
  'POSITION',
  'PERFORMANCE_AGGREGATES',
  'MATCH_EVENTS',
  'EXPECTED_METRICS',
  'PASSING',
  'DEFENDING',
  'GOALKEEPING',
  'TRANSFERS',
  'CONTRACT',
  'MARKET_VALUE',
  'SALARY',
  'INJURY',
  'CAREER_HISTORY',
  'LINEUP',
  'TEAM',
  'COMPETITION',
  'MATCH_RESULT',
]

export type FieldCoverageStatus =
  | 'VERIFIED_AUTOMATED'
  | 'VERIFIED_CONDITIONAL'
  | 'VERIFIED_MANUAL_ONLY'
  | 'DOCUMENTED_ONLY'
  | 'NOT_VERIFIED'
  | 'NOT_AVAILABLE'
  | 'PROHIBITED'
  | 'OUT_OF_SCOPE'

export const FIELD_COVERAGE_STATUSES: readonly FieldCoverageStatus[] = [
  'VERIFIED_AUTOMATED',
  'VERIFIED_CONDITIONAL',
  'VERIFIED_MANUAL_ONLY',
  'DOCUMENTED_ONLY',
  'NOT_VERIFIED',
  'NOT_AVAILABLE',
  'PROHIBITED',
  'OUT_OF_SCOPE',
]

export type AutomationEligibility = 'ELIGIBLE_AUTOMATED' | 'MANUAL_ONLY' | 'PROHIBITED' | 'INELIGIBLE'

export type ConflictEligibility = 'CAN_CONFLICT' | 'MANUAL_CONFLICT_ONLY' | 'NOT_ELIGIBLE'

export type ConfidenceEligibility = 'CAN_INCREASE' | 'NO_INCREASE' | 'NONE'

export interface FieldFamilyCoverage {
  fieldFamily: FieldFamily
  provider: PortfolioProvider
  coverageStatus: FieldCoverageStatus
  evidenceStatus: 'VERIFIED' | 'DOCUMENTED' | 'NOT_VERIFIED' | 'NONE'
  automationEligibility: AutomationEligibility
  conflictEligibility: ConflictEligibility
  confidenceEligibility: ConfidenceEligibility
  manualReviewRequired: boolean
  sourceEvidenceRef: string
  limitations: string[]
}

export interface ProviderRoleAssignment {
  provider: PortfolioProvider
  role: ProviderRole
  reason: string
  sourceEvidenceRef: string
  registryOperationalStatus?: string
}

export type VerificationCoverage =
  | 'MULTI_SOURCE_INDEPENDENT'
  | 'MULTI_SOURCE_NON_INDEPENDENT'
  | 'SINGLE_SOURCE_WITH_OPEN_REFERENCE'
  | 'SINGLE_SOURCE_ONLY'
  | 'MANUAL_REVIEW_REQUIRED'
  | 'INSUFFICIENT'

export const VERIFICATION_COVERAGE_VALUES: readonly VerificationCoverage[] = [
  'MULTI_SOURCE_INDEPENDENT',
  'MULTI_SOURCE_NON_INDEPENDENT',
  'SINGLE_SOURCE_WITH_OPEN_REFERENCE',
  'SINGLE_SOURCE_ONLY',
  'MANUAL_REVIEW_REQUIRED',
  'INSUFFICIENT',
]

export interface FieldAuthorityPolicy {
  fieldFamily: FieldFamily
  authorityOrder: string[]
  note: string
}

export interface DegradedModeResult {
  scenarioId: string
  scenarioLabel: string
  primaryStatus: 'FRESH' | 'STALE' | 'UNAVAILABLE'
  usableFieldFamilies: FieldFamily[]
  unavailableFieldFamilies: FieldFamily[]
  staleFieldFamilies: FieldFamily[]
  publicationBlocked: boolean
  blockingReasons: string[]
  limitations: string[]
  prohibitedSourceAttempts: string[]
}

export interface PublicationTransparency {
  verificationCoverageByFieldFamily: Record<FieldFamily, VerificationCoverage>
  automatedSourceCount: number
  independentSourceCount: number
  openReferenceSourceCount: number
  manualReviewSourceCount: number
  unavailableFieldFamilies: FieldFamily[]
  staleFieldFamilies: FieldFamily[]
  documentedOnlyFieldFamilies: FieldFamily[]
  prohibitedSourceAttempts: string[]
  publicationLimitations: string[]
  publicationStatus: 'READY' | 'BLOCKED' | 'WITH_LIMITATIONS'
  blockingReasons: string[]
}
