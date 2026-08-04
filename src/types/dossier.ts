/**
 * src/types/dossier.ts
 *
 * S11.1 — Canonical Player Dossier type contract.
 *
 * This module defines the authoritative, field-level provenance-carrying
 * data structure for a scouted player. It is the ONLY source of truth for
 * canonical report generation. The legacy PlayerDataJson DTO is a
 * Controlled Compatibility Projection derived from this type (see S11.4).
 *
 * Invariants:
 *   - Every field carries a CanonicalFieldValue<T> — provenance can never
 *     be lost through this type.
 *   - Unknown or unverifiable values MUST use status: 'UNAVAILABLE' or
 *     'MANUAL_REVIEW_REQUIRED', never coerced to zero or empty string.
 *   - AI cannot fabricate values; it can only annotate existing evidence.
 */

import type { CanonicalPlayerField, ProviderName } from './provider'
import type { VerificationCoverage } from '@/lib/providers/portfolio/portfolio-types'

// ---------------------------------------------------------------------------
// FreshnessState
// ---------------------------------------------------------------------------

export type FreshnessState =
  | 'FRESH'       // Within freshness policy window
  | 'STALE'       // Outside freshness policy, but still usable with limitation
  | 'EXPIRED'     // So old it should block publication claims
  | 'UNKNOWN'     // No timestamp available to evaluate

// ---------------------------------------------------------------------------
// FieldProvenance — per-observation source trace
// ---------------------------------------------------------------------------

export interface FieldProvenance {
  /** The provider that produced this observation */
  readonly provider: ProviderName
  /** The provider's own identifier for this player */
  readonly providerPlayerId: string
  /** The raw observation ID this provenance refers to */
  readonly observationId: string
  /** When this value was fetched from the provider */
  readonly fetchedAt: string
  /** When the provider claims this value was observed (if available) */
  readonly observedAt?: string
  /** Provider confidence score [0,1] */
  readonly confidence: number
  /** URL of the raw payload for audit purposes */
  readonly rawPayloadRef: string
}

// ---------------------------------------------------------------------------
// CanonicalFieldValue<T> — the core provenance wrapper
// ---------------------------------------------------------------------------

/**
 * A single canonical field value with full lineage.
 * status drives publication gating:
 *   VERIFIED             — multi-observation consensus, no conflicts
 *   CONFLICTED           — multiple observations disagree; manual review needed
 *   STALE                — value exists but outside freshness policy
 *   UNAVAILABLE          — no observation exists for this field
 *   MANUAL_REVIEW_REQUIRED — observation exists but cannot be auto-verified
 */
export interface CanonicalFieldValue<T> {
  /** The resolved canonical value, or null if unavailable/conflicted */
  readonly value: T | null
  readonly status:
    | 'VERIFIED'
    | 'CONFLICTED'
    | 'STALE'
    | 'UNAVAILABLE'
    | 'MANUAL_REVIEW_REQUIRED'
  /** The observation that was selected as canonical (if any) */
  readonly selectedObservationId?: string
  /** All observations supporting the selected value */
  readonly supportingObservationIds: readonly string[]
  /** Observations that were considered but rejected (e.g. conflicting) */
  readonly rejectedObservationIds: readonly string[]
  /** Full provenance trace for each supporting observation */
  readonly provenance: readonly FieldProvenance[]
  /** ID of the human resolution decision (if a conflict was resolved) */
  readonly resolutionDecisionId?: string
  /** Freshness evaluation of the selected observation */
  readonly freshness: FreshnessState
  /** Verification coverage level as determined by the portfolio engine */
  readonly verificationCoverage: VerificationCoverage
}

// ---------------------------------------------------------------------------
// Helpers to construct UNAVAILABLE and MANUAL_REVIEW_REQUIRED values
// ---------------------------------------------------------------------------

export function unavailableField<T>(): CanonicalFieldValue<T> {
  return {
    value: null,
    status: 'UNAVAILABLE',
    supportingObservationIds: [],
    rejectedObservationIds: [],
    provenance: [],
    freshness: 'UNKNOWN',
    verificationCoverage: 'INSUFFICIENT',
  }
}

export function manualReviewRequired<T>(
  observationId: string,
  provenance: readonly FieldProvenance[],
): CanonicalFieldValue<T> {
  return {
    value: null,
    status: 'MANUAL_REVIEW_REQUIRED',
    selectedObservationId: observationId,
    supportingObservationIds: [observationId],
    rejectedObservationIds: [],
    provenance,
    freshness: 'UNKNOWN',
    verificationCoverage: 'MANUAL_REVIEW_REQUIRED',
  }
}

// ---------------------------------------------------------------------------
// CanonicalIdentity — player identity block
// ---------------------------------------------------------------------------

export interface CanonicalIdentity {
  /** Internal system identifier (UUID) */
  readonly canonicalPlayerId: string
  /** Verified display name */
  readonly name: CanonicalFieldValue<string>
  /** Date of birth (ISO-8601 date string) */
  readonly dateOfBirth: CanonicalFieldValue<string>
  /** Provider ID cross-references */
  readonly providerIds: Readonly<Record<ProviderName, string | undefined>>
  /** Identity verification confidence [0,1]; null if unresolved */
  readonly identityConfidence: number | null
  /** Whether identity has been resolved across providers */
  readonly resolved: boolean
}

// ---------------------------------------------------------------------------
// CanonicalPlayerProfile — physical and positional profile
// ---------------------------------------------------------------------------

export interface CanonicalPlayerProfile {
  readonly height: CanonicalFieldValue<number>
  readonly weight: CanonicalFieldValue<number>
  readonly foot: CanonicalFieldValue<'Right' | 'Left' | 'Both'>
  readonly position: CanonicalFieldValue<string>
  readonly positions: CanonicalFieldValue<readonly string[]>
  readonly citizenship: CanonicalFieldValue<readonly string[]>
  readonly shirtNumber: CanonicalFieldValue<number>
}

// ---------------------------------------------------------------------------
// CanonicalClubContext — current club and competition
// ---------------------------------------------------------------------------

export interface CanonicalClubContext {
  readonly club: CanonicalFieldValue<string>
  readonly league: CanonicalFieldValue<string>
  readonly imageUrl: CanonicalFieldValue<string>
}

// ---------------------------------------------------------------------------
// CanonicalSeasonPerformance — match stats for current/specified season
// ---------------------------------------------------------------------------

export interface CanonicalSeasonPerformance {
  readonly seasonLabel: string
  readonly appearances: CanonicalFieldValue<number>
  readonly minutesPlayed: CanonicalFieldValue<number>
  readonly goals: CanonicalFieldValue<number>
  readonly assists: CanonicalFieldValue<number>
  readonly yellowCards: CanonicalFieldValue<number>
  readonly redCards: CanonicalFieldValue<number>
  readonly rating: CanonicalFieldValue<number>
}

// ---------------------------------------------------------------------------
// CanonicalFinancialData — market value, contract, wages
// ---------------------------------------------------------------------------

export interface CanonicalFinancialData {
  readonly marketValue: CanonicalFieldValue<number>
  readonly marketValueCurrency: CanonicalFieldValue<string>
  readonly contractExpiry: CanonicalFieldValue<string>
  readonly weeklyWage: CanonicalFieldValue<number>
  readonly agentName: CanonicalFieldValue<string>
}

// ---------------------------------------------------------------------------
// CanonicalPlayerDossier — the top-level canonical document
// ---------------------------------------------------------------------------

/**
 * The authoritative player record produced by the canonical pipeline.
 * Every field carries provenance. This is the input to all report projections.
 */
export interface CanonicalPlayerDossier {
  /** Document version (increment on schema changes) */
  readonly schemaVersion: 1
  /** When this dossier was produced */
  readonly generatedAt: string
  /** Feature flag that produced this dossier */
  readonly pipelineVersion: string
  /** Player identity and cross-provider IDs */
  readonly identity: CanonicalIdentity
  /** Physical and positional profile */
  readonly profile: CanonicalPlayerProfile
  /** Current club and competition context */
  readonly clubContext: CanonicalClubContext
  /** Season-level performance (may be empty if no data) */
  readonly seasonPerformances: readonly CanonicalSeasonPerformance[]
  /** Financial data (all UNAVAILABLE if no verified source) */
  readonly financial: CanonicalFinancialData
  /**
   * All fields not yet strongly-typed above are stored here as generic
   * CanonicalFieldValue<unknown> entries, keyed by CanonicalPlayerField.
   * This allows the projection layer to access any field without requiring
   * schema migration for every new field addition.
   */
  readonly additionalFields: Readonly<Record<CanonicalPlayerField, CanonicalFieldValue<unknown>>>
  /**
   * Overall publication status for this dossier.
   * Blocking publication decisions are propagated to sections/claims in S11.3.
   */
  readonly publicationStatus: 'READY' | 'BLOCKED' | 'WITH_LIMITATIONS'
  readonly publicationBlockingReasons: readonly string[]
  readonly publicationLimitations: readonly string[]
}
