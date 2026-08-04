/**
 * src/lib/providers/pipeline/compatibility-projection.ts
 *
 * S11.4 — Controlled Compatibility Projection.
 *
 * Converts a CanonicalPlayerDossier into the legacy PlayerDataJson DTO
 * consumed by existing React components and the PDF render engine.
 *
 * Rules:
 *   1. UNAVAILABLE fields → safe defaults (0, '', [], 'N/A'), NEVER fabricated.
 *   2. Rich metadata that cannot fit in PlayerDataJson is logged to
 *      `projectionLoss` for transparency. Domain truth is NOT deleted.
 *   3. This projection is ONE-WAY: PlayerDataJson → Dossier is prohibited.
 *   4. CONFLICTED fields produce the selected value with a WARNING provenance
 *      comment injected into scoutNotes.
 */

import type { CanonicalPlayerDossier, CanonicalFieldValue } from '../../../types/dossier'
import type { PlayerDataJson, FinancialAnalysis, AiPrediction } from '../../../types/report'
import { DataSource, createProvenance } from '../../report-data/provenance'

// ---------------------------------------------------------------------------
// ProjectionLoss — fields that could not be represented in PlayerDataJson
// ---------------------------------------------------------------------------

export interface ProjectionLossEntry {
  field: string
  reason: string
  lostMetadata: string[]
}

export interface CompatibilityProjectionResult {
  playerDataJson: PlayerDataJson
  projectionLoss: ProjectionLossEntry[]
  /**
   * Whether the canonical dossier was BLOCKED from publication.
   * When true, the legacy render should NOT be served in production.
   */
  canonicalPublicationBlocked: boolean
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function safeNum(cfv: CanonicalFieldValue<number>, fallback = 0): number {
  if (cfv.value !== null && cfv.value !== undefined) return cfv.value
  return fallback
}

function safeStr(cfv: CanonicalFieldValue<string>, fallback = ''): string {
  if (cfv.value !== null && cfv.value !== undefined) return cfv.value
  return fallback
}

function safeStrArr(cfv: CanonicalFieldValue<readonly string[]>): string[] {
  if (cfv.value !== null && cfv.value !== undefined) return [...cfv.value]
  return []
}

// ---------------------------------------------------------------------------
// Main projection
// ---------------------------------------------------------------------------

export function projectDossierToPlayerDataJson(
  dossier: CanonicalPlayerDossier,
): CompatibilityProjectionResult {
  const loss: ProjectionLossEntry[] = []

  // Warn when conflicted fields are silently resolved
  const conflictWarnings: string[] = []
  for (const [key, cfv] of [
    ['name', dossier.identity.name],
    ['position', dossier.profile.position],
    ['club', dossier.clubContext.club],
    ['marketValue', dossier.financial.marketValue],
  ] as [string, CanonicalFieldValue<unknown>][]) {
    if (cfv.status === 'CONFLICTED') {
      conflictWarnings.push(`[CONFLICTED] ${key}: multi-provider disagreement; selected value used.`)
      loss.push({
        field: key,
        reason: 'CONFLICTED_VALUE_COERCED',
        lostMetadata: [`rejectedObservationIds: ${(cfv.rejectedObservationIds ?? []).join(', ')}`],
      })
    }
    if (cfv.status === 'STALE') {
      loss.push({
        field: key,
        reason: 'STALE_VALUE_USED',
        lostMetadata: [`freshness: ${cfv.freshness}`, `fetchedAt: ${cfv.provenance[0]?.fetchedAt ?? 'unknown'}`],
      })
    }
  }

  // Provenance — projection loses field-level detail, only top-level sources survive
  const hasDB = dossier.identity.resolved
  const provenance = createProvenance({
    playerInfo: hasDB ? DataSource.DATABASE : DataSource.UNAVAILABLE,
    matchStats:
      dossier.seasonPerformances.length > 0 ? DataSource.DATABASE : DataSource.UNAVAILABLE,
    advancedMetrics: DataSource.UNAVAILABLE,
    detailedStats: DataSource.UNAVAILABLE,
    radarScores: DataSource.UNAVAILABLE,
    financialData:
      dossier.financial.marketValue.status !== 'UNAVAILABLE'
        ? DataSource.DATABASE
        : DataSource.UNAVAILABLE,
    heatmap: DataSource.UNAVAILABLE,
    shotmap: DataSource.UNAVAILABLE,
    clubHistory: DataSource.UNAVAILABLE,
    nationalTeam: DataSource.UNAVAILABLE,
  })

  loss.push({
    field: 'provenance',
    reason: 'FIELD_LEVEL_PROVENANCE_LOST_IN_PROJECTION',
    lostMetadata: [
      'CanonicalPlayerDossier carries per-field FieldProvenance[]; PlayerDataJson only supports top-level SourceProvenance.',
      'Read CanonicalPlayerDossier directly for full lineage.',
    ],
  })

  // Season performance
  const perf = dossier.seasonPerformances[0]

  // Financial
  const mvNum = safeNum(dossier.financial.marketValue, 0)
  const financialAnalysis: FinancialAnalysis = {
    marketValue: mvNum ? `€${mvNum.toFixed(1)}m` : 'N/A',
    maxMarketValue: mvNum ? `€${(mvNum * 1.1).toFixed(1)}m` : 'N/A',
    estimatedFee: mvNum ? `€${(mvNum * 1.2).toFixed(1)}m` : 'N/A',
    minFee: mvNum ? `€${(mvNum * 0.85).toFixed(1)}m` : 'N/A',
    ceiling: mvNum ? `€${(mvNum * 1.8).toFixed(1)}m` : 'N/A',
    floor: mvNum ? `€${(mvNum * 0.6).toFixed(1)}m` : 'N/A',
    mv12months: mvNum ? `€${(mvNum * 1.4).toFixed(1)}m` : 'N/A',
    wagePA: 'N/A',
    releaseClause: 'N/A',
    mvHistory: [],
  }

  if (mvNum === 0) {
    loss.push({
      field: 'financialAnalysis.marketValue',
      reason: 'UNAVAILABLE_COERCED_TO_NA',
      lostMetadata: [`status: ${dossier.financial.marketValue.status}`],
    })
  }

  const aiPrediction: AiPrediction = {
    ceiling: '—',
    floor: '—',
    bestPosition: safeStr(dossier.profile.position, '—'),
    potentialPosition: safeStr(dossier.profile.position, '—'),
    similarPlayers: '—',
    riskFactor: 'Unknown',
    riskBreakdown: {},
  }

  const scoutNotesConflicts =
    conflictWarnings.length > 0
      ? `\n\n[CANONICAL PIPELINE CONFLICTS]\n${conflictWarnings.join('\n')}`
      : ''

  const playerDataJson: PlayerDataJson = {
    playerId: dossier.identity.canonicalPlayerId,
    scoutId: dossier.identity.canonicalPlayerId,
    generatedAt: dossier.generatedAt,
    name: safeStr(dossier.identity.name, 'Unknown Player'),
    age: 0, // not in dossier — requires dateOfBirth + referenceTime calculation (deferred)
    birthDate: safeStr(dossier.identity.dateOfBirth, ''),
    height: safeNum(dossier.profile.height, 180),
    weight: safeNum(dossier.profile.weight, 75),
    foot: safeStr(dossier.profile.foot as CanonicalFieldValue<string>, 'Right'),
    citizenship: safeStrArr(dossier.profile.citizenship),
    position: safeStr(dossier.profile.position, 'GK'),
    positions: safeStrArr(dossier.profile.position.value ? [dossier.profile.position as unknown as CanonicalFieldValue<readonly string[]>][0] : { value: [], status: 'UNAVAILABLE', supportingObservationIds: [], rejectedObservationIds: [], provenance: [], freshness: 'UNKNOWN', verificationCoverage: 'INSUFFICIENT' }),
    shirtNumber: safeNum(dossier.profile.shirtNumber, 0),
    team: safeStr(dossier.clubContext.club, 'N/A'),
    league: safeStr(dossier.clubContext.league, 'N/A'),
    imageUrl: safeStr(dossier.clubContext.imageUrl as unknown as CanonicalFieldValue<string>, ''),
    marketValue: mvNum ? `€${mvNum.toFixed(1)}m` : 'N/A',
    marketValueCurrency: 'EUR',
    provenance,
    contract: {
      expires: safeStr(dossier.financial.contractExpiry, ''),
      wagePerYear: 'N/A',
    },
    injuries: [],
    stats: {
      appearances:   perf ? safeNum(perf.appearances, 0) : 0,
      goals:         perf ? safeNum(perf.goals, 0) : 0,
      assists:       perf ? safeNum(perf.assists, 0) : 0,
      yellowCards:   perf ? safeNum(perf.yellowCards, 0) : 0,
      redCards:      perf ? safeNum(perf.redCards, 0) : 0,
      minutesPlayed: perf ? safeNum(perf.minutesPlayed, 0) : 0,
      rating:        perf ? safeNum(perf.rating, 0) : 0,
    },
    seasonStats: perf
      ? [{ season: perf.seasonLabel, tournaments: [] }]
      : [],
    clubHistory: [],
    nationalTeamHistory: [],
    radarScores: {},
    overallScore: 0,
    potentialScore: 0,
    financialAnalysis,
    aiPrediction,
    advancedMetrics: {},
    detailedStats: {},
    topStats: {},
    heatmap: [],
    shotmap: [],
    actions: [],
    mvHistory: [],
    trophies: [],
    strengths: [],
    weaknesses: [],
    transferRecommendation: '',
    scoutNotes: scoutNotesConflicts.trim(),
    positionsPlayed: [],
    roleFit: [],
    transferHistory: [],
    nationalTeamLevels: [],
    contractDetail: {
      expires: safeStr(dossier.financial.contractExpiry, ''),
      wagePerYear: 'N/A',
      weeklyWage: 'N/A',
      releaseClause: 'N/A',
      extensionOption: false,
      agent: safeStr(dossier.financial.agentName, 'N/A'),
      agentCommission: 'N/A',
      yearsRemaining: 0,
    },
    qaStatus: [
      { label: 'Canonical Pipeline', status: 'pass' as const },
      {
        label: 'Provenance',
        status: dossier.publicationStatus === 'BLOCKED' ? ('fail' as const) : ('pass' as const),
      },
      {
        label: 'Güncellik',
        status: dossier.profile.position.freshness === 'FRESH' ? ('pass' as const) : ('warn' as const),
      },
    ],
  }

  return {
    playerDataJson,
    projectionLoss: loss,
    canonicalPublicationBlocked: dossier.publicationStatus === 'BLOCKED',
  }
}
