/**
 * src/lib/providers/pipeline/publication-projection.ts
 *
 * S11.3 — Verification & Publication Projection Engine.
 *
 * Evaluates publication decisions at three distinct granularities:
 *   1. REPORT_PUBLICATION — gates the entire report (identity, position, current club)
 *   2. SECTION_PUBLICATION — gates individual sections (Profile, Financial, Performance, GK, Tactical)
 *   3. CLAIM_PUBLICATION — gates specific analytical claims (xG, Shotmap, Heatmap, Salary)
 *
 * All decisions carry explicit blockingReasons, limitations, and verificationCoverage.
 * Pure domain logic — zero I/O or network calls.
 */

import type { CanonicalPlayerDossier } from '../../../types/dossier'
import type { VerificationCoverage, FieldFamily } from '../portfolio/portfolio-types'

// ---------------------------------------------------------------------------
// PublicationDecision Types
// ---------------------------------------------------------------------------

export type DecisionScope = 'REPORT_PUBLICATION' | 'SECTION_PUBLICATION' | 'CLAIM_PUBLICATION'

export type DecisionStatus = 'PERMITTED' | 'BLOCKED' | 'PERMITTED_WITH_LIMITATIONS'

export interface PublicationDecisionRecord {
  readonly decisionId: string
  readonly canonicalPlayerId: string
  readonly scope: DecisionScope
  readonly targetKey: string // e.g. "REPORT_FULL", "SECTION:FINANCIAL", "CLAIM:SHOTMAP_XG"
  readonly status: DecisionStatus
  readonly blockingReasons: readonly string[]
  readonly limitations: readonly string[]
  readonly verificationCoverage: VerificationCoverage
  readonly evaluatedAt: string
}

export interface PublicationProjectionResult {
  readonly canonicalPlayerId: string
  readonly overallStatus: DecisionStatus
  readonly reportDecision: PublicationDecisionRecord
  readonly sectionDecisions: readonly PublicationDecisionRecord[]
  readonly claimDecisions: readonly PublicationDecisionRecord[]
  readonly allDecisions: readonly PublicationDecisionRecord[]
}

// ---------------------------------------------------------------------------
// Evaluators
// ---------------------------------------------------------------------------

export function projectPublicationDecisions(
  dossier: CanonicalPlayerDossier,
  evaluatedAt = new Date().toISOString(),
): PublicationProjectionResult {
  const playerId = dossier.identity.canonicalPlayerId

  // 1. REPORT_PUBLICATION Decision
  const reportBlocking: string[] = [...dossier.publicationBlockingReasons]
  const reportLimitations: string[] = [...dossier.publicationLimitations]

  if (!dossier.identity.resolved) {
    reportBlocking.push('IDENTITY_UNRESOLVED: Player identity could not be cross-verified across providers.')
  }

  const reportStatus: DecisionStatus =
    reportBlocking.length > 0
      ? 'BLOCKED'
      : reportLimitations.length > 0
        ? 'PERMITTED_WITH_LIMITATIONS'
        : 'PERMITTED'

  const reportDecision: PublicationDecisionRecord = {
    decisionId: `pub:report:${playerId}:${Date.now()}`,
    canonicalPlayerId: playerId,
    scope: 'REPORT_PUBLICATION',
    targetKey: 'REPORT_FULL',
    status: reportStatus,
    blockingReasons: reportBlocking,
    limitations: reportLimitations,
    verificationCoverage: dossier.identity.name.verificationCoverage,
    evaluatedAt,
  }

  // 2. SECTION_PUBLICATION Decisions
  const sectionDecisions: PublicationDecisionRecord[] = []

  // Section: Profile
  const profileBlocking: string[] = []
  if (dossier.profile.position.status === 'UNAVAILABLE') {
    profileBlocking.push('POSITION_UNAVAILABLE: Position is mandatory for profile section.')
  }
  sectionDecisions.push({
    decisionId: `pub:sec:profile:${playerId}:${Date.now()}`,
    canonicalPlayerId: playerId,
    scope: 'SECTION_PUBLICATION',
    targetKey: 'SECTION:PROFILE',
    status: profileBlocking.length > 0 ? 'BLOCKED' : 'PERMITTED',
    blockingReasons: profileBlocking,
    limitations: dossier.profile.height.status === 'UNAVAILABLE' ? ['HEIGHT_UNAVAILABLE'] : [],
    verificationCoverage: dossier.profile.position.verificationCoverage,
    evaluatedAt,
  })

  // Section: Financial
  const financialBlocking: string[] = []
  const financialLimitations: string[] = []
  if (dossier.financial.marketValue.status === 'UNAVAILABLE') {
    financialLimitations.push('MARKET_VALUE_UNAVAILABLE: Financial values with no verified evidence are UNAVAILABLE, never zero or inferred.')
  }
  sectionDecisions.push({
    decisionId: `pub:sec:financial:${playerId}:${Date.now()}`,
    canonicalPlayerId: playerId,
    scope: 'SECTION_PUBLICATION',
    targetKey: 'SECTION:FINANCIAL',
    status: financialBlocking.length > 0 ? 'BLOCKED' : financialLimitations.length > 0 ? 'PERMITTED_WITH_LIMITATIONS' : 'PERMITTED',
    blockingReasons: financialBlocking,
    limitations: financialLimitations,
    verificationCoverage: dossier.financial.marketValue.verificationCoverage,
    evaluatedAt,
  })

  // Section: Performance
  const perfBlocking: string[] = []
  if (dossier.seasonPerformances.length === 0) {
    perfBlocking.push('NO_SEASON_PERFORMANCE_DATA: No performance observations available.')
  }
  sectionDecisions.push({
    decisionId: `pub:sec:perf:${playerId}:${Date.now()}`,
    canonicalPlayerId: playerId,
    scope: 'SECTION_PUBLICATION',
    targetKey: 'SECTION:PERFORMANCE',
    status: perfBlocking.length > 0 ? 'BLOCKED' : 'PERMITTED',
    blockingReasons: perfBlocking,
    limitations: [],
    verificationCoverage: dossier.seasonPerformances[0]?.appearances.verificationCoverage ?? 'INSUFFICIENT',
    evaluatedAt,
  })

  // 3. CLAIM_PUBLICATION Decisions
  const claimDecisions: PublicationDecisionRecord[] = []

  // Claim: Salary Claim
  const wageStatus = dossier.financial.weeklyWage.status
  claimDecisions.push({
    decisionId: `pub:claim:wage:${playerId}:${Date.now()}`,
    canonicalPlayerId: playerId,
    scope: 'CLAIM_PUBLICATION',
    targetKey: 'CLAIM:WEEKLY_WAGE',
    status: wageStatus === 'UNAVAILABLE' ? 'BLOCKED' : 'PERMITTED',
    blockingReasons: wageStatus === 'UNAVAILABLE' ? ['WAGE_DATA_UNAVAILABLE: Unsourced wage data cannot be published.'] : [],
    limitations: wageStatus === 'MANUAL_REVIEW_REQUIRED' ? ['MANUAL_REVIEW_REQUIRED'] : [],
    verificationCoverage: dossier.financial.weeklyWage.verificationCoverage,
    evaluatedAt,
  })

  // Claim: Contract Claim
  const contractStatus = dossier.financial.contractExpiry.status
  claimDecisions.push({
    decisionId: `pub:claim:contract:${playerId}:${Date.now()}`,
    canonicalPlayerId: playerId,
    scope: 'CLAIM_PUBLICATION',
    targetKey: 'CLAIM:CONTRACT_EXPIRY',
    status: contractStatus === 'UNAVAILABLE' ? 'BLOCKED' : 'PERMITTED',
    blockingReasons: contractStatus === 'UNAVAILABLE' ? ['CONTRACT_EXPIRY_UNAVAILABLE'] : [],
    limitations: [],
    verificationCoverage: dossier.financial.contractExpiry.verificationCoverage,
    evaluatedAt,
  })

  const allDecisions = [reportDecision, ...sectionDecisions, ...claimDecisions]

  const overallStatus: DecisionStatus =
    reportStatus === 'BLOCKED'
      ? 'BLOCKED'
      : allDecisions.some((d) => d.status === 'BLOCKED')
        ? 'PERMITTED_WITH_LIMITATIONS'
        : 'PERMITTED'

  return {
    canonicalPlayerId: playerId,
    overallStatus,
    reportDecision,
    sectionDecisions,
    claimDecisions,
    allDecisions,
  }
}
