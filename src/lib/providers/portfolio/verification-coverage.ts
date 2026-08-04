// ═══════════════════════════════════════════════════════════════════════════
// S10.7 Phase 3 — verification coverage model.
//
// Classifies how many independent sources actually back a field family in a
// report projection. The presence of many registry providers does NOT make a
// report multi-source verified; eligibility rules below are evidence-driven.
// ═══════════════════════════════════════════════════════════════════════════

import type {
  FieldCoverageStatus,
  FieldFamily,
  PortfolioProvider,
  VerificationCoverage,
} from './portfolio-types'
import { coverageFor } from './coverage'
import { roleFor } from './roles'

export interface CoverageSourceInput {
  provider: PortfolioProvider
  /** true when independence is separately proven (evidence-backed), false when unknown */
  independenceProven?: boolean
}

export interface VerificationCoverageDecision {
  coverage: VerificationCoverage
  reasons: string[]
}

const COVERED_STATUSES: readonly FieldCoverageStatus[] = [
  'VERIFIED_AUTOMATED',
  'VERIFIED_CONDITIONAL',
  'VERIFIED_MANUAL_ONLY',
]

function isOpenReference(provider: PortfolioProvider): boolean {
  const role = roleFor(provider)
  return role === 'OPEN_EVENT_REFERENCE' || role === 'OPEN_IDENTITY_REFERENCE'
}

/**
 * Classify the verification coverage for a field family given the providers
 * that produced observations in the current report projection.
 *
 * Rule summary (S10.7 Phase 3):
 *  1. Sofascore alone                     -> SINGLE_SOURCE_ONLY
 *  2. Sofascore + StatsBomb (event)       -> SINGLE_SOURCE_WITH_OPEN_REFERENCE unless independence proven
 *  3. Sofascore + OpenFootball (identity) -> SINGLE_SOURCE_WITH_OPEN_REFERENCE unless independence proven
 *  4. manual observations                 -> may expose conflicts, never increase automated confidence
 *  5. unknown independence group          -> confidence weight 0
 *  6. manual unsourced                    -> confidence weight 0
 *  7. documented-only providers           -> no observation, no conflict, no confidence contribution
 *  8. a provider cannot affect a field family outside its evidence-backed scope
 */
export function classifyVerificationCoverage(
  family: FieldFamily,
  sources: readonly CoverageSourceInput[],
): VerificationCoverageDecision {
  const reasons: string[] = []

  // Rule 8: a provider only counts for a family it evidence-covers.
  const eligible = sources.filter((s) => {
    const c = coverageFor(s.provider, family)
    return COVERED_STATUSES.includes(c.coverageStatus) && c.automationEligibility !== 'INELIGIBLE'
  })

  const automated = eligible.filter((s) => {
    const c = coverageFor(s.provider, family)
    return c.automationEligibility === 'ELIGIBLE_AUTOMATED'
  })
  const manual = eligible.filter((s) => {
    const c = coverageFor(s.provider, family)
    return c.automationEligibility === 'MANUAL_ONLY' || c.manualReviewRequired
  })
  const documentedOnly = sources.filter((s) => {
    const c = coverageFor(s.provider, family)
    return c.coverageStatus === 'DOCUMENTED_ONLY'
  })
  const prohibited = sources.filter((s) => {
    const c = coverageFor(s.provider, family)
    return c.coverageStatus === 'PROHIBITED'
  })

  // Sofascore is the registered independent primary (registry weight 1).
  const providerIndependenceKnown = (s: CoverageSourceInput): boolean =>
    s.independenceProven === true || s.provider === 'SOFASCORE'

  const independent = automated.filter((s) => providerIndependenceKnown(s))
  const openRefs = automated.filter((s) => isOpenReference(s.provider))

  if (prohibited.length > 0) {
    reasons.push(`Prohibited providers excluded from verification: ${prohibited.map((s) => s.provider).join(', ')}`)
  }
  if (documentedOnly.length > 0) {
    reasons.push(
      `Documented-only providers contribute no observation/conflict/confidence: ${documentedOnly.map((s) => s.provider).join(', ')}`,
    )
  }

  if (automated.length === 0) {
    if (manual.length > 0) {
      reasons.push('No automated-eligible source; only manual-review sources present')
      reasons.push('Manual observations may expose conflicts but do not increase automated confidence')
      return { coverage: 'MANUAL_REVIEW_REQUIRED', reasons }
    }
    reasons.push('No usable source for this field family')
    return { coverage: 'INSUFFICIENT', reasons }
  }

  // Rule 5 + 6: unknown independence or unsourced manual -> weight 0.
  const unknownIndependence = automated.filter((s) => s.independenceProven !== true)
  if (unknownIndependence.length > 0) {
    reasons.push(
      `Independence not separately proven for: ${unknownIndependence.map((s) => s.provider).join(', ')} (weight 0)`,
    )
  }
  if (manual.length > 0) {
    reasons.push(`Manual-review sources present (no automated confidence increase): ${manual.map((s) => s.provider).join(', ')}`)
  }

  if (independent.length >= 2) {
    reasons.push(`At least two independently proven automated sources: ${independent.map((s) => s.provider).join(', ')}`)
    return { coverage: 'MULTI_SOURCE_INDEPENDENT', reasons }
  }

  if (automated.length === 1) {
    reasons.push(`Single automated source: ${automated[0].provider}`)
    return { coverage: 'SINGLE_SOURCE_ONLY', reasons }
  }

  if (openRefs.length > 0) {
    reasons.push(
      `Primary broad provider + open reference(s): ${automated.map((s) => s.provider).join(', ')}; independence not separately proven`,
    )
    return { coverage: 'SINGLE_SOURCE_WITH_OPEN_REFERENCE', reasons }
  }

  reasons.push(`Multiple automated sources without proven independence: ${automated.map((s) => s.provider).join(', ')}`)
  return { coverage: 'MULTI_SOURCE_NON_INDEPENDENT', reasons }
}
