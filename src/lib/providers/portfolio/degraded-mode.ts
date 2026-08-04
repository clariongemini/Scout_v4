// ═══════════════════════════════════════════════════════════════════════════
// S10.7 Phase 5 — degraded mode.
//
// Truthful behavior when the primary broad provider (Sofascore) is
// unavailable/stale. Degraded mode never fabricates current performance and
// never automatically invokes prohibited or documented-only providers.
// ═══════════════════════════════════════════════════════════════════════════

import type { DegradedModeResult, FieldFamily } from './portfolio-types'
import { FIELD_FAMILIES } from './portfolio-types'

export interface DegradedModeInput {
  primaryStatus: 'FRESH' | 'STALE' | 'UNAVAILABLE'
  openEventReferenceAvailable: boolean
  openIdentityReferenceAvailable: boolean
  financialDataMissing: boolean
  manualCitedTransferContractAvailable: boolean
  prohibitedInvocationAttempts?: string[]
}

const MANDATORY_FAMILIES: readonly FieldFamily[] = ['IDENTITY', 'POSITION', 'CURRENT_CLUB']

function unavailableFamiliesFor(
  input: DegradedModeInput,
): { usable: FieldFamily[]; unavailable: FieldFamily[]; stale: FieldFamily[]; limitations: string[] } {
  const all = [...FIELD_FAMILIES]
  const usable: FieldFamily[] = []
  const unavailable: FieldFamily[] = []
  const stale: FieldFamily[] = []
  const limitations: string[] = []

  if (input.primaryStatus === 'STALE') {
    // Previously stored observations usable only when freshness policy allows.
    stale.push('PERFORMANCE_AGGREGATES', 'MATCH_EVENTS', 'EXPECTED_METRICS', 'PASSING', 'DEFENDING', 'GOALKEEPING')
    limitations.push('Sofascore data is STALE: previous stored observations used only where the freshness policy allows; current performance is never fabricated')
  }

  for (const family of all) {
    if (family === 'MARKET_VALUE' || family === 'SALARY' || family === 'TRANSFERS') {
      if (family === 'TRANSFERS') {
        if (input.primaryStatus !== 'FRESH' && !input.manualCitedTransferContractAvailable) {
          unavailable.push(family)
          continue
        }
      } else if (input.financialDataMissing) {
        unavailable.push(family)
        continue
      }
    }
    if (input.primaryStatus === 'FRESH') {
      usable.push(family)
      continue
    }
    if (input.primaryStatus === 'STALE' && stale.includes(family)) {
      continue
    }
    if (family === 'MATCH_EVENTS' || family === 'EXPECTED_METRICS' || family === 'PASSING' || family === 'DEFENDING' || family === 'GOALKEEPING') {
      if (input.openEventReferenceAvailable) usable.push(family)
      else unavailable.push(family)
      continue
    }
    if (family === 'IDENTITY' || family === 'PHYSICAL_PROFILE' || family === 'TEAM' || family === 'COMPETITION' || family === 'MATCH_RESULT') {
      if (input.openIdentityReferenceAvailable) usable.push(family)
      else unavailable.push(family)
      continue
    }
    if (family === 'TRANSFERS' || family === 'CONTRACT') {
      if (input.manualCitedTransferContractAvailable) usable.push(family)
      else unavailable.push(family)
      continue
    }
    // Remaining families (CAREER_HISTORY, INJURY, LINEUP, CURRENT_CLUB,
    // POSITION, PERFORMANCE_AGGREGATES) are not substitutable by open refs.
    unavailable.push(family)
  }

  if (input.financialDataMissing) {
    limitations.push('Financial fields are UNAVAILABLE (not zero); market value, transfer fee and salary are never inferred')
  }
  if (!input.manualCitedTransferContractAvailable && input.primaryStatus !== 'FRESH') {
    limitations.push('No cited transfer/contract reference: TRANSFERS/CONTRACT remain UNAVAILABLE')
  }
  if (input.primaryStatus !== 'FRESH' && !input.openEventReferenceAvailable && !input.openIdentityReferenceAvailable) {
    limitations.push('No usable broad source: unsupported fields become UNAVAILABLE')
  }

  return { usable, unavailable, stale, limitations }
}

export function evaluateDegradedMode(scenarioId: string, scenarioLabel: string, input: DegradedModeInput): DegradedModeResult {
  const { usable, unavailable, stale, limitations } = unavailableFamiliesFor(input)

  const missingMandatory = MANDATORY_FAMILIES.filter((f) => unavailable.includes(f))
  const prohibitedSourceAttempts = input.prohibitedInvocationAttempts ?? []

  const blockingReasons: string[] = []
  let publicationBlocked = false
  if (missingMandatory.length > 0 && input.primaryStatus === 'UNAVAILABLE') {
    publicationBlocked = true
    blockingReasons.push(`Missing Mandatory field families block publication: ${missingMandatory.join(', ')}`)
  }
  if (prohibitedSourceAttempts.length > 0) {
    publicationBlocked = true
    blockingReasons.push(`Prohibited provider invocation attempt recorded: ${prohibitedSourceAttempts.join(', ')}`)
  }

  return {
    scenarioId,
    scenarioLabel,
    primaryStatus: input.primaryStatus,
    usableFieldFamilies: usable,
    unavailableFieldFamilies: unavailable,
    staleFieldFamilies: stale,
    publicationBlocked,
    blockingReasons,
    limitations,
    prohibitedSourceAttempts,
  }
}
