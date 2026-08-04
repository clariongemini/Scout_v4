import { createClient } from '@/lib/supabase/server'
import type {
  PlayerDataJson,
  AdvancedMetrics,
  DetailedStats,
  FinancialAnalysis,
  AiPrediction,
} from '@/types/report'
import { safeJsonArray, safeJsonObj, num, str, numOrNull, clampPercentile } from '@/lib/report-data/report-normalizer'
import {
  SAVING_KEYS, PASSING_KEYS, POSSESSION_KEYS, DISCIPLINE_KEYS,
  ADVANCED_KEYS, enrichWithSofascore,
} from '@/lib/report-data/report-enricher'
import { loadMockById } from '@/lib/report-data/report-source'
import { SourceUnavailableError, ReportNotFoundError } from '@/lib/report-data/report-errors'
import { createProvenance } from '@/lib/report-data/provenance'
import { DataSource, type SourceProvenance } from '@/lib/report-data/provenance'

// ---------------------------------------------------------------------------
// S11.5 — Shadow Mode
// Set CANONICAL_REPORT_SHADOW_MODE=true to run the canonical pipeline in
// parallel and log parity differences. Legacy output is unchanged.
// Set CANONICAL_REPORT_PIPELINE_ENABLED=true (S11.7) to switch production.
// ---------------------------------------------------------------------------
const SHADOW_MODE = process.env.CANONICAL_REPORT_SHADOW_MODE === 'true'
const CANONICAL_ENABLED = process.env.CANONICAL_REPORT_PIPELINE_ENABLED === 'true'

async function runCanonicalShadow(reportId: string, legacyResult: PlayerDataJson | null): Promise<void> {
  try {
    // Lazy import to avoid loading the canonical pipeline in non-shadow mode
    const { MemoryObservationStore } = await import('@/lib/providers/storage/memory-observation-store')
    const { projectObservationsToDossier } = await import('@/lib/providers/pipeline/observation-to-dossier')
    const { projectDossierToPlayerDataJson } = await import('@/lib/providers/pipeline/compatibility-projection')
    const { createObservation } = await import('@/lib/providers/core/observation')

    const store = new MemoryObservationStore()
    const records = await store.getByPlayerId(reportId)

    if (records.length === 0) {
      console.log(`[SHADOW] ${reportId}: no canonical observations found — parity check skipped`)
      return
    }

    // Adapt storage ObservationRecord → domain ProviderObservation<unknown>
    const observations = records.map((rec) =>
      createObservation({
        ingestionRunId: rec.ingestionRunId,
        canonicalPlayerId: rec.canonicalPlayerId,
        provider: rec.provider,
        providerPlayerId: rec.providerPlayerId,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        canonicalField: rec.canonicalField as any,
        value: rec.value,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        valueType: rec.valueType as any,
        fetchedAt: rec.fetchedAt,
        rawPayloadRef: rec.rawPayloadRef,
        normalizationVersion: rec.normalizationVersion,
        observedAt: rec.observedAt,
        confidence: rec.confidence,
        metadata: rec.metadata as Record<string, unknown> | undefined,
      })
    )

    const { MemoryPublicationDecisionStore } = await import('@/lib/providers/storage/publication-decision-store')
    const { projectPublicationDecisions } = await import('@/lib/providers/pipeline/publication-projection')

    const dossier = projectObservationsToDossier(
      reportId,
      observations,
      null, // conflict report: deferred to S11.5 full integration
      {
        referenceTime: new Date().toISOString(),
        pipelineVersion: 'S11.5-SHADOW',
      }
    )

    // S11.3 — Publication Decision Projection & Persistence
    const publicationProjection = projectPublicationDecisions(dossier)
    const decisionStore = new MemoryPublicationDecisionStore()
    await decisionStore.save(reportId, publicationProjection.allDecisions)

    const { playerDataJson: canonicalResult, projectionLoss, canonicalPublicationBlocked } = projectDossierToPlayerDataJson(dossier)

    // Parity check: compare key fields between legacy and canonical outputs
    const parityIssues: string[] = []
    if (legacyResult) {
      if (canonicalResult.name !== legacyResult.name) {
        parityIssues.push(`name: legacy=${legacyResult.name} canonical=${canonicalResult.name}`)
      }
      if (canonicalResult.position !== legacyResult.position) {
        parityIssues.push(`position: legacy=${legacyResult.position} canonical=${canonicalResult.position}`)
      }
      if (canonicalResult.team !== legacyResult.team) {
        parityIssues.push(`team: legacy=${legacyResult.team} canonical=${canonicalResult.team}`)
      }
    }

    console.log(`[SHADOW] ${reportId}: canonical pipeline ran`, {
      publicationStatus: dossier.publicationStatus,
      overallPublicationDecision: publicationProjection.overallStatus,
      decisionsGenerated: publicationProjection.allDecisions.length,
      canonicalPublicationBlocked,
      parityIssues: parityIssues.length > 0 ? parityIssues : 'PARITY_OK',
      projectionLossCount: projectionLoss.length,
    })
  } catch (err) {
    // Shadow mode MUST NOT affect the production path
    console.error(`[SHADOW] ${reportId}: canonical pipeline error (non-blocking):`, err)
  }
}

// ---------------------------------------------------------------------------
// S11.7 — Controlled Cutover
// When CANONICAL_REPORT_PIPELINE_ENABLED=true, run canonical pipeline and
// return canonical PlayerDataJson. Supports CANONICAL_CUTOVER_PLAYER_ALLOWLIST.
// ---------------------------------------------------------------------------
export async function runCanonicalCutover(
  reportId: string,
  customStore?: InstanceType<typeof import('@/lib/providers/storage/memory-observation-store').MemoryObservationStore>,
  customDecisionStore?: InstanceType<typeof import('@/lib/providers/storage/publication-decision-store').MemoryPublicationDecisionStore>,
): Promise<PlayerDataJson | null> {
  const allowlistEnv = process.env.CANONICAL_CUTOVER_PLAYER_ALLOWLIST
  if (allowlistEnv && allowlistEnv !== '*') {
    const allowedIds = allowlistEnv.split(',').map((id) => id.trim()).filter(Boolean)
    const isAllowed = allowedIds.includes(reportId) || allowedIds.some((id) => reportId.includes(id))
    if (!isAllowed) {
      console.log(`[CANONICAL_CUTOVER] ${reportId}: player not in allowlist (${allowlistEnv}) — using legacy pipeline`)
      return null
    }
  }

  try {
    const { globalMemoryObservationStore } = await import('@/lib/providers/storage/memory-observation-store')
    const { projectObservationsToDossier } = await import('@/lib/providers/pipeline/observation-to-dossier')
    const { projectDossierToPlayerDataJson } = await import('@/lib/providers/pipeline/compatibility-projection')
    const { createObservation } = await import('@/lib/providers/core/observation')
    const { globalMemoryPublicationDecisionStore } = await import('@/lib/providers/storage/publication-decision-store')
    const { projectPublicationDecisions } = await import('@/lib/providers/pipeline/publication-projection')

    const store = customStore ?? globalMemoryObservationStore
    const records = await store.getByPlayerId(reportId)

    if (records.length === 0) {
      console.warn(`[CANONICAL_CUTOVER] ${reportId}: no canonical observations found in store — falling back to legacy pipeline`)
      return null
    }

    const observations = records.map((rec) =>
      createObservation({
        ingestionRunId: rec.ingestionRunId,
        canonicalPlayerId: rec.canonicalPlayerId,
        provider: rec.provider,
        providerPlayerId: rec.providerPlayerId,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        canonicalField: rec.canonicalField as any,
        value: rec.value,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        valueType: rec.valueType as any,
        fetchedAt: rec.fetchedAt,
        rawPayloadRef: rec.rawPayloadRef,
        normalizationVersion: rec.normalizationVersion,
        observedAt: rec.observedAt,
        confidence: rec.confidence,
        metadata: rec.metadata as Record<string, unknown> | undefined,
      })
    )

    const dossier = projectObservationsToDossier(
      reportId,
      observations,
      null,
      {
        referenceTime: new Date().toISOString(),
        pipelineVersion: 'S11.7-CUTOVER',
      }
    )

    const publicationProjection = projectPublicationDecisions(dossier)
    const decisionStore = customDecisionStore ?? globalMemoryPublicationDecisionStore
    await decisionStore.save(reportId, publicationProjection.allDecisions)

    const { playerDataJson, canonicalPublicationBlocked } = projectDossierToPlayerDataJson(dossier)

    if (canonicalPublicationBlocked) {
      console.warn(`[CANONICAL_CUTOVER] ${reportId}: canonical dossier publication is BLOCKED (${dossier.publicationStatus})`)
      if (isProduction()) {
        console.error(`[CANONICAL_CUTOVER] ${reportId}: REPORT_PUBLICATION is BLOCKED in production — withholding publication`)
        return null
      }
    }

    return playerDataJson
  } catch (err) {
    console.error(`[CANONICAL_CUTOVER] ${reportId}: canonical execution failed — falling back to legacy:`, err)
    return null
  }
}

interface MetricsEntry {
  total?: number
  percentile?: number
}
type MetricsMap = Record<string, MetricsEntry | number>

interface ClubHistoryItem {
  club_name?: string
  from_year?: string
  to_year?: string
  appearances?: number
  goals?: number
  assists?: number
  fee_raw?: string
  fee_num?: number
}

interface NationalTeamItem {
  team_name?: string
  caps?: number
  goals?: number
  debut_date?: string
}

interface MvHistoryItem {
  recorded_at?: string
  value_num?: number
  team_name?: string
}

interface Injury {
  injury_type?: string
  start_date?: string
  end_date?: string
  days_missed?: number
  games_missed?: number
}

interface Trophy {
  team_name?: string
  competition?: string
  seasons_won?: string[]
  ccode?: string
}

interface SeasonStat {
  season?: string
  tournaments?: string[]
  appearances?: number
  minutes?: number
  rating?: number
}

interface Trait {
  trait_type?: string
  description?: string
}

interface ActionPoint {
  x?: number
  y?: number
  action_type?: string
}

interface ShotmapPoint {
  x?: number
  y?: number
  goal_crossed_y?: number
  goal_crossed_z?: number
  event_type?: string
  is_on_target?: boolean
  is_blocked?: boolean
  expected_goals?: number
  shot_type?: string
  situation?: string
  player_name?: string
  team_color?: string
  match_date?: string
}

interface HeatmapPoint {
  x?: number
  y?: number
  intensity?: number
}

interface ContractPayload extends Record<string, unknown> {
  signed_date?: string
  expiry_date?: string
  wage_per_year_raw?: string
  release_clause_raw?: string
  extension_option?: boolean
}

interface ReportFullRow {
  report_id: string
  report_id_external: string | null
  status: string | null
  version: number | null
  overall_score: number | null
  potential_score: number | null
  transfer_recommendation: string | null
  scout_notes: string | null
  risk_factor: string | null
  ai_ceiling: number | null
  ai_floor: number | null
  ai_best_position: string | null
  ai_similar_players: string | null
  season: string | null
  data_sources: string[] | null
  scout_handle: string | null
  scout_name: string | null
  player_id: string | null
  player_name: string | null
  position: string | null
  height_cm: number | null
  weight_kg: number | null
  foot: string | null
  citizenship: string[] | null
  team_name: string | null
  league_name: string | null
  market_value_raw: string | null
  market_value_num: number | null
  image_url: string | null
  birth_date: string | null
  age: number | null
  shot_stopping: number | null
  distribution: number | null
  area_control: number | null
  reflexes: number | null
  agility: number | null
  decision_making: number | null
  contract_json: unknown
  club_history: unknown
  national_team: unknown
  mv_history: unknown
  injuries: unknown
  trophies: unknown
  season_stats: unknown
  traits: unknown
  metrics: unknown
  actions: unknown
  shotmap: unknown
  heatmap: unknown
}

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production'
}

export async function serializeReport(
  reportId: string
): Promise<PlayerDataJson | null> {
  let supabase
  let dbAvailable = true
  try {
    supabase = await createClient()
  } catch {
    dbAvailable = false
  }

  if (!supabase || !dbAvailable) {
    if (isProduction()) {
      console.error(`[serializeReport] Database unavailable in production for ${reportId}`)
      throw new SourceUnavailableError('supabase', 'Database client creation failed in production')
    }
    const mock = await loadMockById(reportId)
    if (!mock) return null
    mock.provenance = createProvenance({
      playerInfo: DataSource.SNAPSHOT,
      matchStats: DataSource.SNAPSHOT,
      advancedMetrics: DataSource.DERIVED,
      detailedStats: DataSource.DERIVED,
      radarScores: DataSource.SNAPSHOT,
      financialData: DataSource.UNAVAILABLE,
      heatmap: DataSource.SNAPSHOT,
      shotmap: DataSource.SNAPSHOT,
      clubHistory: DataSource.SNAPSHOT,
      nationalTeam: DataSource.SNAPSHOT,
    })
    return mock
  }

  const { data: raw, error } = await supabase
    .from('v_report_full')
    .select('*')
    .eq('report_id', reportId)
    .single()

  if (error || !raw) {
    if (isProduction()) {
      console.error(`[serializeReport] ${reportId} not found in production:`, error)
      throw new ReportNotFoundError(reportId)
    }
    console.warn(`[serializeReport] ${reportId}: fallback to mock (development)`)
    const mock = await loadMockById(reportId)
    if (!mock) throw new ReportNotFoundError(reportId)
    mock.provenance = createProvenance({
      playerInfo: DataSource.FALLBACK,
      matchStats: DataSource.FALLBACK,
      advancedMetrics: DataSource.DERIVED,
      detailedStats: DataSource.DERIVED,
      radarScores: DataSource.FALLBACK,
      financialData: DataSource.UNAVAILABLE,
      heatmap: DataSource.FALLBACK,
      shotmap: DataSource.FALLBACK,
      clubHistory: DataSource.FALLBACK,
      nationalTeam: DataSource.FALLBACK,
    })
    return mock
  }

  const row = raw as unknown as ReportFullRow

  const metrics = safeJsonObj<MetricsMap>(row.metrics)
  const clubHistoryArr = safeJsonArray<ClubHistoryItem>(row.club_history)
  const nationalTeamArr = safeJsonArray<NationalTeamItem>(row.national_team)
  const mvHistoryArr = safeJsonArray<MvHistoryItem>(row.mv_history)
  const injuriesArr = safeJsonArray<Injury>(row.injuries)
  const trophiesArr = safeJsonArray<Trophy>(row.trophies)
  const seasonStatsArr = safeJsonArray<SeasonStat>(row.season_stats)
  const traitsArr = safeJsonArray<Trait>(row.traits)
  const actionsArr = safeJsonArray<ActionPoint>(row.actions)
  const shotmapArr = safeJsonArray<ShotmapPoint>(row.shotmap)
  const heatmapArr = safeJsonArray<HeatmapPoint>(row.heatmap)
  const contractObj = safeJsonObj<ContractPayload>(row.contract_json)

  const advancedMetrics: AdvancedMetrics = {}
  for (const key of ADVANCED_KEYS) {
    if (metrics[key] !== undefined) {
      advancedMetrics[key] = metrics[key] as unknown as AdvancedMetrics[typeof key]
    }
  }

  function entryTotal(key: string, fallback: number): number {
    const v = metrics[key]
    if (v != null && typeof v === 'object' && 'total' in v) return num(v.total as number, fallback)
    return fallback
  }

  const detailedStats: DetailedStats = {}
  const savingStats: Record<string, { total: number; percentile: number }> = {}
  const passingStats: Record<string, { total: number; percentile: number }> = {}
  const possessionStats: Record<string, { total: number; percentile: number }> = {}
  const disciplineStats: Record<string, { total: number; percentile: number }> = {}

  for (const [key, val] of Object.entries(metrics)) {
    if (!val || typeof val !== 'object') continue
    const entry = val as { total?: number; percentile?: number }
    const entryTotal = numOrNull(entry.total)
    const entryPercentile = clampPercentile(num(entry.percentile, 50))
    if (entryTotal === null) continue
    if (SAVING_KEYS.has(key)) savingStats[key] = { total: entryTotal, percentile: entryPercentile }
    if (PASSING_KEYS.has(key)) passingStats[key] = { total: entryTotal, percentile: entryPercentile }
    if (POSSESSION_KEYS.has(key)) possessionStats[key] = { total: entryTotal, percentile: entryPercentile }
    if (DISCIPLINE_KEYS.has(key)) disciplineStats[key] = { total: entryTotal, percentile: entryPercentile }
  }

  if (Object.keys(savingStats).length) detailedStats.saving = savingStats
  if (Object.keys(passingStats).length) detailedStats.passing = passingStats
  if (Object.keys(possessionStats).length) detailedStats.possession = possessionStats
  if (Object.keys(disciplineStats).length) detailedStats.discipline = disciplineStats

  if (row.player_id) {
    enrichWithSofascore(
      { advancedMetrics, detailedStats },
      row.player_id,
      row.position ?? 'GK'
    )
  }

  const topStats: Record<string, { total: number | null; percentile: number }> = {}
  for (const [key, val] of Object.entries(metrics)) {
    if (!val || typeof val !== 'object') continue
    const entry = val as { total?: number; percentile?: number }
    topStats[key] = { total: numOrNull(entry.total), percentile: clampPercentile(num(entry.percentile, 50)) }
  }

  const mvValue = num(row.market_value_num)
  const maxMv = mvHistoryArr.reduce((max: number, m) => Math.max(max, num(m.value_num)), 0)

  const financialAnalysis: FinancialAnalysis = {
    marketValue: mvValue ? `€${mvValue.toFixed(1)}m` : str(row.market_value_raw, 'N/A'),
    maxMarketValue: maxMv ? `€${maxMv.toFixed(1)}m` : 'N/A',
    // No evidence-backed transfer fee model — emit null rather than formula-derived values
    estimatedFee: null,
    minFee: null,
    ceiling: null,
    floor: null,
    mv12months: null,
    wagePA: str(contractObj.wage_per_year_raw, 'N/A'),
    releaseClause: str(contractObj.release_clause_raw, 'N/A'),
    mvHistory: mvHistoryArr.map((m) => ({
      date: str(m.recorded_at),
      value: num(m.value_num) * 1_000_000,
      team: str(m.team_name ?? undefined),
    })),
  }

  const aiPrediction: AiPrediction = {
    ceiling: str(row.ai_ceiling ? `${row.ai_ceiling}/100` : '—'),
    floor: str(row.ai_floor ? `${row.ai_floor}/100` : '—'),
    bestPosition: str(row.position),
    potentialPosition: str(row.ai_best_position ?? row.position),
    similarPlayers: str(row.ai_similar_players, '—'),
    riskFactor: str(row.risk_factor, 'Low'),
    riskBreakdown: {},
  }

  const radarScores: Record<string, number> = {
    'Şut Çıkarma': num(row.shot_stopping, 50),
    'Dağıtım': num(row.distribution, 50),
    'Alan Hakimiyeti': num(row.area_control, 50),
    'Refleks': num(row.reflexes, 50),
    'Çeviklik': num(row.agility, 50),
    'Karar Verme': num(row.decision_making, 50),
  }

  const overall = num(row.overall_score, Math.round(Object.values(radarScores).reduce((a, b) => a + b, 0) / 6))
  const potential = num(row.potential_score, Math.min(overall + 12, 99))

  const strengths: string[] = []
  const weaknesses: string[] = []
  for (const t of traitsArr) {
    if (t.trait_type === 'strength') strengths.push(str(t.description))
    else if (t.trait_type === 'weakness') weaknesses.push(str(t.description))
  }

  const hasFinancialData = mvValue > 0 || mvHistoryArr.length > 0 || str(row.market_value_raw, 'N/A') !== 'N/A'

  const provenance: SourceProvenance = createProvenance({
    playerInfo: DataSource.DATABASE,
    matchStats: DataSource.DATABASE,
    advancedMetrics: Object.keys(advancedMetrics).length > 0 ? DataSource.DERIVED : DataSource.DATABASE,
    detailedStats: Object.keys(detailedStats).length > 0 ? DataSource.DERIVED : DataSource.DATABASE,
    radarScores: DataSource.DATABASE,
    financialData: hasFinancialData ? DataSource.DATABASE : DataSource.UNAVAILABLE,
    heatmap: heatmapArr.length > 0 ? DataSource.DATABASE : DataSource.UNAVAILABLE,
    shotmap: shotmapArr.length > 0 ? DataSource.DATABASE : DataSource.UNAVAILABLE,
    clubHistory: clubHistoryArr.length > 0 ? DataSource.DATABASE : DataSource.UNAVAILABLE,
    nationalTeam: nationalTeamArr.length > 0 ? DataSource.DATABASE : DataSource.UNAVAILABLE,
  })

  const result: PlayerDataJson = {
    playerId: str(row.player_id),
    scoutId: str(row.report_id),
    generatedAt: new Date().toISOString(),
    name: str(row.player_name, 'Unknown Player'),
    firstName: str(row.player_name ?? '').split(' ')[0] || undefined,
    lastName: str(row.player_name ?? '').split(' ').slice(1).join(' ') || undefined,
    age: num(row.age, 25),
    birthDate: str(row.birth_date ?? ''),
    height: num(row.height_cm, 180),
    weight: num(row.weight_kg, 75),
    foot: str(row.foot, 'Right'),
    citizenship: (row.citizenship as string[]) || [],
    position: str(row.position, 'GK'),
    positions: [str(row.position, 'GK')],
    // null = not observed; never fabricate 0 as a shirt number
    shirtNumber: null,
    team: str(row.team_name, 'N/A'),
    league: str(row.league_name, 'N/A'),
    imageUrl: str(row.image_url ?? ''),
    marketValue: financialAnalysis.marketValue,
    marketValueCurrency: 'EUR',
    provenance,
    contract: {
      signed: str(contractObj.signed_date ?? ''),
      expires: str(contractObj.expiry_date ?? ''),
      wagePerYear: str(contractObj.wage_per_year_raw, 'N/A'),
      releaseClause: str(contractObj.release_clause_raw, 'N/A'),
      extensionOption: Boolean(contractObj.extension_option),
    },
    injuries: injuriesArr.map((i) => ({
      type: str(i.injury_type),
      startDate: str(i.start_date ?? ''),
      endDate: str(i.end_date ?? ''),
      daysMissed: num(i.days_missed, 0),
      gamesMissed: num(i.games_missed, 0),
    })),
    stats: {
      appearances: entryTotal('appearances', seasonStatsArr.reduce((s, ss) => s + num(ss.appearances), 0)),
      goals: entryTotal('goals', 0),
      assists: entryTotal('assists', 0),
      yellowCards: entryTotal('yellow_cards', 0),
      redCards: entryTotal('red_cards', 0),
      minutesPlayed: entryTotal('minutes_played', seasonStatsArr.reduce((s, ss) => s + num(ss.minutes), 0)),
      rating: entryTotal('rating', seasonStatsArr.reduce((s, ss) => s + num(ss.rating), 0) / Math.max(seasonStatsArr.length, 1)),
    },
    seasonStats: seasonStatsArr.map((s) => ({
      season: str(s.season),
      tournaments: (s.tournaments ?? []).map((t) => ({ name: t })),
    })),
    clubHistory: clubHistoryArr.map((c) => ({
      club: str(c.club_name),
      fromYear: str(c.from_year),
      toYear: str(c.to_year ?? undefined),
      appearances: num(c.appearances),
      // null = not observed from DB; only set if DB provides non-null value
      goals: c.goals != null ? num(c.goals) : null,
      assists: c.assists != null ? num(c.assists) : null,
      feeRaw: str(c.fee_raw ?? undefined),
      feeNum: num(c.fee_num, undefined as unknown as number) || undefined,
    })),
    nationalTeamHistory: nationalTeamArr.map((n) => ({
      team: str(n.team_name),
      caps: num(n.caps),
      goals: num(n.goals),
      debutDate: str(n.debut_date ?? undefined),
    })),
    radarScores,
    overallScore: overall,
    potentialScore: potential,
    financialAnalysis,
    aiPrediction,
    advancedMetrics,
    detailedStats,
    topStats,
    heatmap: heatmapArr.map((h) => ({ x: num(h.x), y: num(h.y), intensity: num(h.intensity, 1) })),
    shotmap: shotmapArr.map((s) => ({
      x: num(s.x),
      y: num(s.y),
      goalCrossedY: num(s.goal_crossed_y),
      goalCrossedZ: num(s.goal_crossed_z),
      eventType: str(s.event_type),
      isOnTarget: Boolean(s.is_on_target),
      isBlocked: Boolean(s.is_blocked),
      expectedGoals: num(s.expected_goals),
      shotType: str(s.shot_type ?? undefined),
      situation: str(s.situation ?? undefined),
      playerName: str(s.player_name ?? undefined),
      teamColor: str(s.team_color ?? undefined),
      matchDate: str(s.match_date ?? undefined),
    })),
    actions: actionsArr.map((a) => ({ x: num(a.x), y: num(a.y), type: str(a.action_type) })),
    mvHistory: mvHistoryArr.map((m) => ({
      date: str(m.recorded_at),
      value: num(m.value_num) * 1_000_000,
      team: str(m.team_name ?? undefined),
    })),
    trophies: trophiesArr.map((t) => ({
      team: str(t.team_name),
      competition: str(t.competition),
      seasonsWon: t.seasons_won ?? [],
      ccode: str(t.ccode ?? undefined),
    })),
    strengths,
    weaknesses,
    transferRecommendation: str(row.transfer_recommendation, ''),
    scoutNotes: str(row.scout_notes, ''),
    // null = unavailable (distinct from verified-empty [])
    positionsPlayed: null,
    roleFit: null,
    transferHistory: null,
    nationalTeamLevels: null,
    contractDetail: {
      signed: str(contractObj.signed_date ?? ''),
      expires: str(contractObj.expiry_date ?? ''),
      yearsRemaining: 0,
      wagePerYear: str(contractObj.wage_per_year_raw, 'N/A'),
      weeklyWage: 'N/A',
      releaseClause: str(contractObj.release_clause_raw, 'N/A'),
      extensionOption: Boolean(contractObj.extension_option),
      // agent must never be populated from player_name — unavailable
      agent: null,
      agentCommission: 'N/A',
    },
    qaStatus: [
      { label: 'Veri Bütünlüğü', status: 'pass' as const },
      { label: 'API Durumu', status: 'pass' as const },
      { label: 'Güncellik', status: 'warn' as const },
    ],
  }

  // S11.5 — Shadow Mode: run canonical pipeline in parallel (non-blocking)
  if (SHADOW_MODE && !CANONICAL_ENABLED) {
    void runCanonicalShadow(reportId, result)
  }

  // S11.7 — Canonical Cutover: when enabled, canonical pipeline IS the primary output
  if (CANONICAL_ENABLED) {
    const canonicalResult = await runCanonicalCutover(reportId)
    if (canonicalResult) {
      return canonicalResult
    }
  }

  return result
}
