// ═══════════════════════════════════════════════════════════════════════════
// S10.7 Phases 6 + 7 — publication transparency and publication rules.
//
// Every generated report projection must expose the transparency model and be
// gated by the publication rules. A report is never labelled "multi-source
// verified" merely because multiple providers exist in the registry.
// ═══════════════════════════════════════════════════════════════════════════

import type {
  FieldFamily,
  PublicationTransparency,
  VerificationCoverage,
} from './portfolio-types'
import { FIELD_FAMILIES } from './portfolio-types'
import type { VerificationCoverageDecision } from './verification-coverage'
import { classifyVerificationCoverage } from './verification-coverage'
import type { CoverageSourceInput } from './verification-coverage'

export interface PublicationInput {
  verificationByFamily: Record<FieldFamily, VerificationCoverageDecision>
  automatedSourceCount: number
  independentSourceCount: number
  openReferenceSourceCount: number
  manualReviewSourceCount: number
  staleFieldFamilies?: FieldFamily[]
  documentedOnlyFieldFamilies?: FieldFamily[]
  prohibitedSourceAttempts?: string[]
  unavailableFieldFamilies?: FieldFamily[]
}

export function buildPublicationTransparency(input: PublicationInput): PublicationTransparency {
  const verificationCoverageByFieldFamily = Object.fromEntries(
    FIELD_FAMILIES.map((f) => [f, input.verificationByFamily[f]?.coverage ?? 'INSUFFICIENT']),
  ) as Record<FieldFamily, VerificationCoverage>

  const staleFieldFamilies = input.staleFieldFamilies ?? []
  const documentedOnlyFieldFamilies = input.documentedOnlyFieldFamilies ?? []
  const unavailableFieldFamilies = input.unavailableFieldFamilies ?? []
  const prohibitedSourceAttempts = input.prohibitedSourceAttempts ?? []

  const { publicationStatus, publicationLimitations, blockingReasons } = evaluatePublicationRules({
    verificationCoverageByFieldFamily,
    automatedSourceCount: input.automatedSourceCount,
    independentSourceCount: input.independentSourceCount,
    openReferenceSourceCount: input.openReferenceSourceCount,
    manualReviewSourceCount: input.manualReviewSourceCount,
    unavailableFieldFamilies,
    staleFieldFamilies,
    documentedOnlyFieldFamilies,
    prohibitedSourceAttempts,
  })

  return {
    verificationCoverageByFieldFamily,
    automatedSourceCount: input.automatedSourceCount,
    independentSourceCount: input.independentSourceCount,
    openReferenceSourceCount: input.openReferenceSourceCount,
    manualReviewSourceCount: input.manualReviewSourceCount,
    unavailableFieldFamilies,
    staleFieldFamilies,
    documentedOnlyFieldFamilies,
    prohibitedSourceAttempts,
    publicationLimitations,
    publicationStatus,
    blockingReasons,
  }
}

export function evaluatePublicationRules(transparency: Omit<PublicationTransparency, 'publicationLimitations' | 'publicationStatus' | 'blockingReasons'>): {
  publicationStatus: 'READY' | 'BLOCKED' | 'WITH_LIMITATIONS'
  publicationLimitations: string[]
  blockingReasons: string[]
} {
  const limitations: string[] = []
  const blockingReasons: string[] = []

  // Rule: SINGLE_SOURCE_ONLY must be visible.
  const singleSourceFamilies = FIELD_FAMILIES.filter(
    (f) => transparency.verificationCoverageByFieldFamily[f] === 'SINGLE_SOURCE_ONLY',
  )
  if (singleSourceFamilies.length > 0) {
    limitations.push(`SINGLE_SOURCE_ONLY is visible for: ${singleSourceFamilies.join(', ')}`)
  }

  // Rule: a report must not be multi-source verified without independent sources.
  const multiSourceLabel = FIELD_FAMILIES.some(
    (f) => transparency.verificationCoverageByFieldFamily[f] === 'MULTI_SOURCE_INDEPENDENT',
  )
  if (!multiSourceLabel && transparency.automatedSourceCount > 1) {
    limitations.push('Automated source count > 1 but no MULTI_SOURCE_INDEPENDENT family: report is NOT multi-source verified')
  }

  // Rule: financial values with no verified evidence must be unavailable, not zero.
  if (transparency.unavailableFieldFamilies.includes('MARKET_VALUE') || transparency.unavailableFieldFamilies.includes('SALARY')) {
    limitations.push('Financial values with no verified evidence are UNAVAILABLE, never zero or inferred')
  }

  // Rule: stale performance beyond policy may block current-form claims.
  if (transparency.staleFieldFamilies.length > 0) {
    limitations.push(`Stale field families beyond freshness policy: ${transparency.staleFieldFamilies.join(', ')}`)
  }

  // Rule: documented-only providers cannot satisfy publication gates.
  if (transparency.documentedOnlyFieldFamilies.length > 0) {
    limitations.push(`Documented-only field families cannot satisfy publication gates: ${transparency.documentedOnlyFieldFamilies.join(', ')}`)
  }

  // Rule: prohibited providers cannot satisfy publication gates.
  if (transparency.prohibitedSourceAttempts.length > 0) {
    blockingReasons.push(`Prohibited provider invocation attempts present: ${transparency.prohibitedSourceAttempts.join(', ')}`)
  }

  // Rule: manual unsourced values cannot satisfy mandatory verification.
  const manualOnlyFamilies = FIELD_FAMILIES.filter(
    (f) => transparency.verificationCoverageByFieldFamily[f] === 'MANUAL_REVIEW_REQUIRED',
  )
  if (manualOnlyFamilies.length > 0) {
    limitations.push(`Manual-review-only families cannot satisfy mandatory automated verification: ${manualOnlyFamilies.join(', ')}`)
  }

  // Rule: missing mandatory identity fields block publication.
  const mandatoryIdentityMissing = ['IDENTITY', 'POSITION', 'CURRENT_CLUB'].filter((f) =>
    transparency.unavailableFieldFamilies.includes(f as FieldFamily),
  ) as FieldFamily[]
  if (mandatoryIdentityMissing.length > 0) {
    blockingReasons.push(`Missing Mandatory identity fields block publication: ${mandatoryIdentityMissing.join(', ')}`)
  }

  if (blockingReasons.length > 0) {
    return { publicationStatus: 'BLOCKED', publicationLimitations: limitations, blockingReasons }
  }
  if (limitations.length > 0) {
    return { publicationStatus: 'WITH_LIMITATIONS', publicationLimitations: limitations, blockingReasons }
  }
  return { publicationStatus: 'READY', publicationLimitations: [], blockingReasons: [] }
}

export function classifyFamilySources(
  family: FieldFamily,
  sources: readonly CoverageSourceInput[],
): VerificationCoverageDecision {
  return classifyVerificationCoverage(family, sources)
}
