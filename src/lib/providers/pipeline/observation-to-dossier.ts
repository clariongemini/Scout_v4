/**
 * src/lib/providers/pipeline/observation-to-dossier.ts
 *
 * S11.2 — Observation-to-Dossier Projection Engine.
 *
 * Converts a resolved set of ProviderObservation[] (from the storage layer)
 * into a CanonicalPlayerDossier, applying:
 *   1. Field-level conflict detection via ConflictReport
 *   2. Freshness evaluation via FreshnessPolicy
 *   3. Verification coverage via the portfolio engine
 *   4. Publication status gating
 *
 * This function is PURE: it takes observations + config and returns a dossier.
 * It does NOT read from storage, make network calls, or write evidence.
 * Shadow mode wiring happens in S11.5 (serializeReport integration).
 */

import type { ProviderObservation } from '../core/observation'
import type { CanonicalPlayerField } from '@/types/provider'
import type {
  CanonicalPlayerDossier,
  CanonicalFieldValue,
  CanonicalIdentity,
  CanonicalPlayerProfile,
  CanonicalClubContext,
  CanonicalSeasonPerformance,
  CanonicalFinancialData,
  FieldProvenance,
  FreshnessState,
} from '@/types/dossier'
import { unavailableField } from '../../../types/dossier'
import type { ConflictReport, FieldResolution } from '../conflict/conflict-types'
import type { VerificationCoverage } from '@/lib/providers/portfolio/portfolio-types'
import type { ProviderName } from '@/types/provider'

// ---------------------------------------------------------------------------
// ProjectionConfig
// ---------------------------------------------------------------------------

export interface ProjectionConfig {
  /** ISO-8601 timestamp used as "now" for freshness evaluation */
  readonly referenceTime: string
  /**
   * Maximum age in milliseconds before a value is considered STALE.
   * Default: 7 days (604_800_000 ms).
   */
  readonly stalenessThresholdMs?: number
  /**
   * Maximum age in milliseconds before a value is considered EXPIRED.
   * Default: 90 days (7_776_000_000 ms).
   */
  readonly expiryThresholdMs?: number
  /** Pipeline version string included in the dossier for traceability */
  readonly pipelineVersion: string
}

const DEFAULT_STALENESS_MS = 7 * 24 * 60 * 60 * 1000   // 7 days
const DEFAULT_EXPIRY_MS    = 90 * 24 * 60 * 60 * 1000  // 90 days

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function evaluateFreshness(
  fetchedAt: string,
  referenceTime: string,
  stalenessMs: number,
  expiryMs: number,
): FreshnessState {
  const fetchedTs = Date.parse(fetchedAt)
  if (isNaN(fetchedTs)) return 'UNKNOWN'
  const referenceTs = Date.parse(referenceTime)
  if (isNaN(referenceTs)) return 'UNKNOWN'
  const ageMsVal = referenceTs - fetchedTs
  if (ageMsVal > expiryMs) return 'EXPIRED'
  if (ageMsVal > stalenessMs) return 'STALE'
  return 'FRESH'
}

function observationToProvenance(obs: ProviderObservation<unknown>): FieldProvenance {
  return {
    provider: obs.provider,
    providerPlayerId: obs.providerPlayerId,
    observationId: obs.observationId,
    fetchedAt: obs.fetchedAt,
    observedAt: obs.observedAt,
    confidence: obs.confidence,
    rawPayloadRef: obs.rawPayloadRef,
  }
}

function deriveVerificationCoverage(
  observations: readonly ProviderObservation<unknown>[],
): VerificationCoverage {
  const validObs = observations.filter((o) => o.status === 'VALID')
  const uniqueProviders = new Set(validObs.map((o) => o.provider))

  if (uniqueProviders.size === 0) return 'INSUFFICIENT'
  if (uniqueProviders.has('manual')) {
    if (uniqueProviders.size === 1) return 'MANUAL_REVIEW_REQUIRED'
    // manual + automated = still needs review
    return 'MANUAL_REVIEW_REQUIRED'
  }

  if (uniqueProviders.size >= 2) {
    // Heuristic: providers are considered independent if they are different orgs.
    // Full independence matrix is defined in the portfolio engine (S10.7).
    // For S11.2, two non-manual providers = MULTI_SOURCE_NON_INDEPENDENT as conservative default.
    return 'MULTI_SOURCE_NON_INDEPENDENT'
  }

  return 'SINGLE_SOURCE_ONLY'
}

function buildFieldValue<T>(
  field: CanonicalPlayerField,
  observations: readonly ProviderObservation<unknown>[],
  conflictReport: ConflictReport | null,
  config: ProjectionConfig,
): CanonicalFieldValue<T> {
  const stalenessMs = config.stalenessThresholdMs ?? DEFAULT_STALENESS_MS
  const expiryMs = config.expiryThresholdMs ?? DEFAULT_EXPIRY_MS

  const fieldObs = observations.filter(
    (o) => o.canonicalField === field && o.status === 'VALID',
  )

  if (fieldObs.length === 0) {
    return unavailableField<T>()
  }

  const verificationCoverage = deriveVerificationCoverage(fieldObs)

  // Check conflict report for this field
  const conflict = conflictReport?.conflicts.find((c) => c.canonicalField === field)
  const hasConflict = conflict && conflict.severity !== 'CORROBORATED'

  // Select canonical observation: prefer highest confidence, then most recent
  const sorted = [...fieldObs].sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence
    return Date.parse(b.fetchedAt) - Date.parse(a.fetchedAt)
  })

  let selectedObs = sorted[0]
  let resolutionDecisionId: string | undefined

  // If there's a conflict resolution, honour it
  if (hasConflict && conflict?.resolution) {
    const resolved = fieldObs.find(
      (o) => o.observationId === (conflict.resolution as FieldResolution).chosenObservationId,
    )
    if (resolved) {
      selectedObs = resolved
      resolutionDecisionId = `conflict:${conflict.canonicalField}:${conflict.resolution.chosenObservationId}`
    }
  }

  const freshness = evaluateFreshness(
    selectedObs.fetchedAt,
    config.referenceTime,
    stalenessMs,
    expiryMs,
  )

  const supportingObservationIds = sorted.map((o) => o.observationId)
  const rejectedObs = fieldObs.filter((o) => o.observationId !== selectedObs.observationId)
  const rejectedObservationIds = hasConflict
    ? rejectedObs.map((o) => o.observationId)
    : []

  const status = (() => {
    if (hasConflict && !conflict?.resolution) return 'CONFLICTED' as const
    if (freshness === 'EXPIRED') return 'STALE' as const
    if (freshness === 'STALE') return 'STALE' as const
    if (verificationCoverage === 'MANUAL_REVIEW_REQUIRED') return 'MANUAL_REVIEW_REQUIRED' as const
    return 'VERIFIED' as const
  })()

  return {
    value: selectedObs.value as T,
    status,
    selectedObservationId: selectedObs.observationId,
    supportingObservationIds,
    rejectedObservationIds,
    provenance: fieldObs.map(observationToProvenance),
    resolutionDecisionId,
    freshness,
    verificationCoverage,
  }
}

// ---------------------------------------------------------------------------
// Sub-projection builders
// ---------------------------------------------------------------------------

function buildIdentity(
  canonicalPlayerId: string,
  observations: readonly ProviderObservation<unknown>[],
  conflictReport: ConflictReport | null,
  config: ProjectionConfig,
): CanonicalIdentity {
  const providerIds: Record<ProviderName, string | undefined> = {
    sofascore: undefined,
    transfermarkt: undefined,
    fbref: undefined,
    fotmob: undefined,
    opta: undefined,
    wyscout: undefined,
    manual: undefined,
  }

  // Populate providerIds from any observation
  for (const obs of observations) {
    providerIds[obs.provider] = obs.providerPlayerId
  }

  const nameField = buildFieldValue<string>('name', observations, conflictReport, config)
  const dobField = buildFieldValue<string>('dateOfBirth', observations, conflictReport, config)

  // Identity confidence: average of all valid observation confidences
  const validObs = observations.filter((o) => o.status === 'VALID')
  const identityConfidence =
    validObs.length > 0
      ? validObs.reduce((sum, o) => sum + o.confidence, 0) / validObs.length
      : null

  return {
    canonicalPlayerId,
    name: nameField,
    dateOfBirth: dobField,
    providerIds,
    identityConfidence,
    resolved: identityConfidence !== null && identityConfidence > 0.5,
  }
}

function buildProfile(
  observations: readonly ProviderObservation<unknown>[],
  conflictReport: ConflictReport | null,
  config: ProjectionConfig,
): CanonicalPlayerProfile {
  return {
    height:      buildFieldValue<number>('height', observations, conflictReport, config),
    weight:      buildFieldValue<number>('weight', observations, conflictReport, config),
    foot:        buildFieldValue<'Right' | 'Left' | 'Both'>('foot', observations, conflictReport, config),
    position:    buildFieldValue<string>('position', observations, conflictReport, config),
    positions:   buildFieldValue<readonly string[]>('positionUsage', observations, conflictReport, config),
    citizenship: buildFieldValue<readonly string[]>('citizenship', observations, conflictReport, config),
    shirtNumber: buildFieldValue<number>('shirtNumber', observations, conflictReport, config),
  }
}

function buildClubContext(
  observations: readonly ProviderObservation<unknown>[],
  conflictReport: ConflictReport | null,
  config: ProjectionConfig,
): CanonicalClubContext {
  return {
    club:     buildFieldValue<string>('club', observations, conflictReport, config),
    league:   buildFieldValue<string>('league', observations, conflictReport, config),
    imageUrl: unavailableField<string>(), // imageUrl has no CanonicalPlayerField mapping yet
  }
}

function buildSeasonPerformance(
  observations: readonly ProviderObservation<unknown>[],
  conflictReport: ConflictReport | null,
  config: ProjectionConfig,
): CanonicalSeasonPerformance {
  return {
    seasonLabel: new Date(config.referenceTime).getFullYear().toString(),
    appearances:   buildFieldValue<number>('matchAppearances', observations, conflictReport, config),
    minutesPlayed: buildFieldValue<number>('minutesPlayed', observations, conflictReport, config),
    goals:         buildFieldValue<number>('goals', observations, conflictReport, config),
    assists:       buildFieldValue<number>('assists', observations, conflictReport, config),
    yellowCards:   buildFieldValue<number>('yellowCards', observations, conflictReport, config),
    redCards:      buildFieldValue<number>('redCards', observations, conflictReport, config),
    rating:        buildFieldValue<number>('rating', observations, conflictReport, config),
  }
}

function buildFinancial(
  observations: readonly ProviderObservation<unknown>[],
  conflictReport: ConflictReport | null,
  config: ProjectionConfig,
): CanonicalFinancialData {
  return {
    marketValue:         buildFieldValue<number>('marketValue', observations, conflictReport, config),
    marketValueCurrency: unavailableField<string>(), // currency is implicit (EUR) — no canonical field
    contractExpiry:      buildFieldValue<string>('contractExpiry', observations, conflictReport, config),
    weeklyWage:          buildFieldValue<number>('weeklyWage', observations, conflictReport, config),
    agentName:           buildFieldValue<string>('agentName', observations, conflictReport, config),
  }
}

function buildPublicationStatus(
  identity: CanonicalIdentity,
  profile: CanonicalPlayerProfile,
  clubContext: CanonicalClubContext,
): { status: 'READY' | 'BLOCKED' | 'WITH_LIMITATIONS'; blocking: string[]; limitations: string[] } {
  const blocking: string[] = []
  const limitations: string[] = []

  // REPORT_PUBLICATION blockers (S13 §10.3 rules, enforced here at dossier level)
  if (!identity.resolved) blocking.push('IDENTITY_UNRESOLVED')
  if (clubContext.club.status === 'UNAVAILABLE') blocking.push('CURRENT_CLUB_UNAVAILABLE')
  if (profile.position.status === 'UNAVAILABLE') blocking.push('POSITION_UNAVAILABLE')

  // Limitations
  if (identity.name.status === 'CONFLICTED') limitations.push('IDENTITY_NAME_CONFLICTED')
  if (profile.height.status === 'UNAVAILABLE') limitations.push('HEIGHT_UNAVAILABLE')
  if (profile.foot.status === 'UNAVAILABLE') limitations.push('FOOT_UNAVAILABLE')

  if (blocking.length > 0) return { status: 'BLOCKED', blocking, limitations }
  if (limitations.length > 0) return { status: 'WITH_LIMITATIONS', blocking, limitations }
  return { status: 'READY', blocking: [], limitations: [] }
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/**
 * Projects a list of provider observations into a CanonicalPlayerDossier.
 *
 * @param canonicalPlayerId  The resolved canonical player ID (must be pre-verified)
 * @param observations       All valid observations for this player
 * @param conflictReport     Output of ConflictDetector (or null if none)
 * @param config             Projection configuration
 */
export function projectObservationsToDossier(
  canonicalPlayerId: string,
  observations: readonly ProviderObservation<unknown>[],
  conflictReport: ConflictReport | null,
  config: ProjectionConfig,
): CanonicalPlayerDossier {
  if (!canonicalPlayerId) {
    throw new Error('projectObservationsToDossier: canonicalPlayerId is required')
  }

  const identity    = buildIdentity(canonicalPlayerId, observations, conflictReport, config)
  const profile     = buildProfile(observations, conflictReport, config)
  const clubContext = buildClubContext(observations, conflictReport, config)

  // Build season performance only if at least one performance observation exists
  const perfFields: CanonicalPlayerField[] = ['matchAppearances', 'minutesPlayed', 'goals', 'assists']
  const hasPerfData = observations.some(
    (o) => perfFields.includes(o.canonicalField) && o.status === 'VALID',
  )
  const seasonPerformances: CanonicalSeasonPerformance[] = hasPerfData
    ? [buildSeasonPerformance(observations, conflictReport, config)]
    : []

  const financial = buildFinancial(observations, conflictReport, config)

  // Build additionalFields for all CanonicalPlayerFields not already covered above
  const coveredFields = new Set<CanonicalPlayerField>([
    'height', 'weight', 'foot', 'position', 'positionUsage', 'citizenship', 'shirtNumber',
    'club', 'league',
    'matchAppearances', 'minutesPlayed', 'goals', 'assists', 'yellowCards', 'redCards', 'rating',
    'marketValue', 'contractExpiry', 'weeklyWage', 'agentName',
    'dateOfBirth',
  ])

  const allFields = observations.map((o) => o.canonicalField)
  const extraFields = [...new Set(allFields)].filter((f) => !coveredFields.has(f))

  const additionalFields: Record<CanonicalPlayerField, CanonicalFieldValue<unknown>> = {} as Record<
    CanonicalPlayerField,
    CanonicalFieldValue<unknown>
  >
  for (const field of extraFields) {
    additionalFields[field] = buildFieldValue<unknown>(field, observations, conflictReport, config)
  }

  const pub = buildPublicationStatus(identity, profile, clubContext)

  return {
    schemaVersion: 1,
    generatedAt: config.referenceTime,
    pipelineVersion: config.pipelineVersion,
    identity,
    profile,
    clubContext,
    seasonPerformances,
    financial,
    additionalFields,
    publicationStatus: pub.status,
    publicationBlockingReasons: pub.blocking,
    publicationLimitations: pub.limitations,
  }
}
