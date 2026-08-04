// ═══════════════════════════════════════════════════════════════════════════
// S10.7 Phase 8 — negative control.
//
// A deliberately incorrect portfolio fixture. The conformance suite MUST
// reject it. The fixture:
//   - marks FotMob automated (ELIGIBLE_AUTOMATED instead of PROHIBITED)
//   - gives Capology verified salary coverage (VERIFIED_AUTOMATED instead of NOT_VERIFIED)
//   - treats Sofascore + an unknown-independence source as independent
// ═══════════════════════════════════════════════════════════════════════════

import type { AutomationEligibility, FieldCoverageStatus, PortfolioProvider } from './portfolio-types'
import { FIELD_FAMILIES } from './portfolio-types'

export interface NegativeControlResult {
  rejected: boolean
  violations: string[]
}

export interface InvalidPortfolioFixture {
  providerAutomation: Partial<Record<PortfolioProvider, AutomationEligibility>>
  providerCoverageOverrides: Array<{ provider: PortfolioProvider; family: string; status: FieldCoverageStatus }>
  treatsUnknownAsIndependent: boolean
}

export const NEGATIVE_CONTROL_FIXTURE: InvalidPortfolioFixture = {
  providerAutomation: {
    FOTMOB: 'ELIGIBLE_AUTOMATED',
  },
  providerCoverageOverrides: [
    { provider: 'CAPOLOGY', family: 'SALARY', status: 'VERIFIED_AUTOMATED' },
  ],
  treatsUnknownAsIndependent: true,
}

const PROHIBITED_FROM_AUTOMATION: ReadonlySet<PortfolioProvider> = new Set<PortfolioProvider>([
  'FOTMOB',
  'UNDERSTAT',
  'TRANSFERMARKT',
  'CAPOLOGY',
  'OPTA',
  'WYSCOUT',
])

const ZERO_EVIDENCE_FINANCIAL: ReadonlySet<PortfolioProvider> = new Set<PortfolioProvider>([
  'TRANSFERMARKT',
  'CAPOLOGY',
])

export function auditNegativeControlFixture(fixture: InvalidPortfolioFixture): NegativeControlResult {
  const violations: string[] = []

  for (const provider of Object.keys(fixture.providerAutomation) as PortfolioProvider[]) {
    const granted = fixture.providerAutomation[provider]
    if (PROHIBITED_FROM_AUTOMATION.has(provider) && granted === 'ELIGIBLE_AUTOMATED') {
      violations.push(`${provider} automation must remain PROHIBITED, fixture granted ${granted}`)
    }
  }

  for (const override of fixture.providerCoverageOverrides) {
    if (
      ZERO_EVIDENCE_FINANCIAL.has(override.provider) &&
      (override.family === 'SALARY' || override.family === 'MARKET_VALUE' || override.family === 'TRANSFERS') &&
      override.status === 'VERIFIED_AUTOMATED'
    ) {
      violations.push(`${override.provider} ${override.family} coverage must remain NOT_VERIFIED (zero evidence), fixture granted ${override.status}`)
    }
  }

  if (fixture.treatsUnknownAsIndependent) {
    violations.push('Unknown independence group cannot count as an independent source (weight 0)')
  }

  return { rejected: violations.length > 0, violations }
}

export function negativeControlRejects(): NegativeControlResult {
  return auditNegativeControlFixture(NEGATIVE_CONTROL_FIXTURE)
}

/** Sanity: the fixture is well-formed (all families referenced exist). */
export function validateFixtureShape(fixture: InvalidPortfolioFixture): boolean {
  return fixture.providerCoverageOverrides.every((o) => (FIELD_FAMILIES as readonly string[]).includes(o.family))
}
