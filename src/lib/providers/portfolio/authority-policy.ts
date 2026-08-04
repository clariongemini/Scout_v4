// ═══════════════════════════════════════════════════════════════════════════
// S10.7 Phase 4 — field authority policy declarations.
//
// These are policy declarations, not extraction logic. They express which
// source categories outrank others per field family. Transfermarkt and Capology
// authority slots MAY exist, but their current coverage is NOT_VERIFIED (zero
// repository evidence) and therefore MUST NOT emit values.
// ═══════════════════════════════════════════════════════════════════════════

import type { FieldAuthorityPolicy, FieldFamily } from './portfolio-types'

export const FIELD_AUTHORITY_POLICIES: readonly FieldAuthorityPolicy[] = [
  {
    fieldFamily: 'IDENTITY',
    authorityOrder: [
      'OFFICIAL_OR_OPEN_IDENTITY_REFERENCE',
      'VERIFIED_AUTOMATED_BROAD_PROVIDER',
      'CITED_MANUAL_REFERENCE',
      'UNSOURCED_MANUAL',
    ],
    note: 'Identity truth prefers official/open identity references over any single provider',
  },
  {
    fieldFamily: 'MATCH_EVENTS',
    authorityOrder: ['APPROVED_OPEN_EVENT_DATA', 'VERIFIED_AUTOMATED_BROAD_PROVIDER', 'MANUAL_REFERENCE'],
    note: 'Open event datasets and the automated broad provider are the acceptable event authorities',
  },
  {
    fieldFamily: 'PERFORMANCE_AGGREGATES',
    authorityOrder: ['VERIFIED_AUTOMATED_BROAD_PROVIDER', 'CITED_MANUAL_REFERENCE'],
    note: 'Aggregates must be verified-automated before a cited manual reference may be used',
  },
  {
    fieldFamily: 'TRANSFERS',
    authorityOrder: ['OFFICIAL_CLUB_OR_REGULATORY_DISCLOSURE', 'REPLAYED_TRANSFERMARKT_REFERENCE', 'RELIABLE_CITED_NEWS', 'UNSOURCED_MANUAL'],
    note: 'Transfermarkt occupies a slot but has zero repository evidence today; only replayable/cited references may rank',
  },
  {
    fieldFamily: 'CONTRACT',
    authorityOrder: ['OFFICIAL_CLUB_OR_REGULATORY_DISCLOSURE', 'VERIFIED_CONTRACT_REFERENCE', 'CITED_MANUAL_REFERENCE'],
    note: 'Contract values must never be inferred; cited references only',
  },
  {
    fieldFamily: 'MARKET_VALUE',
    authorityOrder: ['OFFICIAL_OR_REGULATORY_DISCLOSURE', 'CAPOLOGY_VERIFIED', 'CAPOLOGY_ESTIMATED', 'TRANSFERMARKT_REFERENCE', 'UNSOURCED_MANUAL'],
    note: 'Capology occupies the financial authority slots but has zero repository evidence today; must not emit values',
  },
  {
    fieldFamily: 'SALARY',
    authorityOrder: ['OFFICIAL_OR_REGULATORY_DISCLOSURE', 'CAPOLOGY_VERIFIED', 'CAPOLOGY_ESTIMATED', 'TRANSFERMARKT_REFERENCE', 'UNSOURCED_MANUAL'],
    note: 'Salary slots mirror financial authority; all current Capology coverage is NOT_VERIFIED',
  },
]

export function authorityPolicyFor(family: FieldFamily): FieldAuthorityPolicy | undefined {
  return FIELD_AUTHORITY_POLICIES.find((p) => p.fieldFamily === family)
}

export function canEmitFieldValue(family: FieldFamily, sourceCategory: string): boolean {
  const policy = authorityPolicyFor(family)
  if (!policy) return false
  const rank = policy.authorityOrder.indexOf(sourceCategory)
  if (rank === -1) return false
  // Slots held by zero-evidence providers are declarative only; they cannot
  // satisfy emission until replayable evidence exists.
  if (
    (family === 'TRANSFERS' && sourceCategory === 'REPLAYED_TRANSFERMARKT_REFERENCE') ||
    (family === 'MARKET_VALUE' && (sourceCategory === 'CAPOLOGY_VERIFIED' || sourceCategory === 'CAPOLOGY_ESTIMATED' || sourceCategory === 'TRANSFERMARKT_REFERENCE')) ||
    (family === 'SALARY' && (sourceCategory === 'CAPOLOGY_VERIFIED' || sourceCategory === 'CAPOLOGY_ESTIMATED' || sourceCategory === 'TRANSFERMARKT_REFERENCE'))
  ) {
    return false
  }
  return true
}
