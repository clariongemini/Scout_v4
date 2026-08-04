// ═══════════════════════════════════════════════════════════════════════════
// S10.7 Phase 1 — provider role taxonomy.
//
// Roles classify how a provider participates in the product. They are derived
// from the S10.6.1 evidence and MUST NOT override the S10.1 compliance-gate
// decisions (automation permission, operational status, independence weight).
// ═══════════════════════════════════════════════════════════════════════════

import type { PortfolioProvider, ProviderRole, ProviderRoleAssignment } from './portfolio-types'

const ROLE_TABLE: Record<PortfolioProvider, ProviderRole> = {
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
  MANUAL: 'MANUAL_REVIEW_REFERENCE',
}

export const PROVIDER_ROLES: readonly ProviderRoleAssignment[] = (
  Object.entries(ROLE_TABLE) as [PortfolioProvider, ProviderRole][]
).map(([provider, role]) => ({
  provider,
  role,
  reason: 'Derived from S10.6.1 coverage evidence; role does not override the S10.1 compliance gate',
  sourceEvidenceRef: '.opencode/evidence/s10/s10-6-1/provider-field-coverage-matrix.json',
}))

export function roleFor(provider: PortfolioProvider): ProviderRole {
  return ROLE_TABLE[provider]
}
