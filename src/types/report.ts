// ============================================================================
// FSRS v8.1 — PlayerDataJson (The Contract)
// Matches the exact shape consumed by React components + Playwright PDF engine.
// Zero-ambiguity DTO — every field optional with fallback defaults at runtime.
// ============================================================================

export interface Contract {
  signed?: string
  expires?: string
  wagePerYear?: string
  releaseClause?: string
  extensionOption?: boolean
  agentCommission?: string
  signingDate?: string
  contractLength?: string
}

export interface ContractDetail {
  signed?: string
  expires?: string
  yearsRemaining?: number
  wagePerYear?: string
  weeklyWage?: string
  releaseClause?: string
  extensionOption?: boolean
  /** null = not observed / unavailable; never 'N/A' in domain layer */
  agent?: string | null
  agentCommission?: string
  signingDate?: string
  contractLength?: string
}

export interface Injury {
  type: string
  startDate?: string
  endDate?: string
  daysMissed?: number
  gamesMissed: number
}

export interface Stats {
  appearances: number
  goals: number
  assists: number
  yellowCards: number
  redCards: number
  minutesPlayed: number
  rating: number
}

export interface SeasonStat {
  season: string
  tournaments: { name: string }[]
  appearances?: number
  goals?: number
  assists?: number
  minutesPlayed?: number
  rating?: number
}

export interface ClubHistoryItem {
  club: string
  fromYear: string
  toYear?: string
  appearances: number
  /** null = not observed / unavailable; 0 = verified zero */
  goals: number | null
  /** null = not observed / unavailable; 0 = verified zero */
  assists: number | null
  feeRaw?: string
  feeNum?: number
  logoUrl?: string
}

export interface NationalTeamItem {
  team: string
  caps: number
  goals: number
  debutDate?: string
}

export interface FinancialAnalysis {
  marketValue: string
  maxMarketValue: string
  /** null = no evidence-backed transfer fee data; never formula-derived */
  estimatedFee: string | null
  /** null = no evidence-backed transfer fee data */
  minFee: string | null
  /** null = no evidence-backed valuation model */
  ceiling: string | null
  /** null = no evidence-backed valuation model */
  floor: string | null
  /** null = no evidence-backed 12-month projection */
  mv12months: string | null
  wagePA: string
  releaseClause: string
  mvHistory: MvHistoryItem[]
}

export interface MvHistoryItem {
  date: string
  value: number
  team?: string
}

export interface AiPrediction {
  ceiling: string
  floor: string
  bestPosition: string
  potentialPosition: string
  similarPlayers: string
  riskFactor: string
  riskBreakdown: Record<string, string>
}

export interface AdvancedMetrics {
  psxgGa?: { total: number; percentile: number }
  crossClaimingPct?: { percentage: number; attempted: number; successful: number; percentile: number }
  launchPct?: { percentage: number; percentile: number }
  sweeperActionsOutsideBox?: { total: number; perMatch: number; percentile: number }
  passUnderPressure?: { percentage: number; percentile: number }
  goalKickAccuracy?: { percentage: number; percentile: number }
  throwsAccurate?: { total: number; percentile: number }
  defensiveActionsOutsideBox?: { total: number; perMatch: number; percentile: number }
  avgGoalKickDistance?: number
  maxSpeedKmH?: number
  avgDistanceCoveredKm?: number
  penaltySaveRatio?: { saved: number; faced: number; percentage: number; percentile: number }
  claimSuccessRate?: { percentage: number; percentile: number }
  [key: string]: unknown
}

export interface DetailedStats {
  saving?: Record<string, { total: number; percentile: number }>
  passing?: Record<string, { total: number; percentile: number }>
  possession?: Record<string, { total: number; percentile: number }>
  discipline?: Record<string, { total: number; percentile: number }>
  defensive?: Record<string, { total: number; percentile: number }>
  attacking?: Record<string, { total: number; percentile: number }>
  physical?: Record<string, { total: number; percentile: number }>
}

export interface HeatmapPoint {
  x: number
  y: number
  intensity?: number
}

export interface ShotmapPoint {
  x: number
  y: number
  goalCrossedY: number
  goalCrossedZ: number
  eventType: string
  isOnTarget: boolean
  isBlocked: boolean
  expectedGoals: number
  shotType?: string
  situation?: string
  playerName?: string
  teamColor?: string
  matchDate?: string
}

export interface ActionPoint {
  x: number
  y: number
  type: string
}

export interface Trophy {
  team: string
  competition: string
  seasonsWon: string[]
  ccode?: string
}

export interface TeamColors {
  color?: string
  colorAlternate?: string
  colorAway?: string
  colorAwayAlternate?: string
}

export interface Traits {
  key?: string
  title?: string
  items?: unknown[]
}

export interface NextMatch {
  matchId?: number
  homeId?: number
  awayId?: number
  homeName?: string
  awayName?: string
  matchDate?: string
}

export interface PositionPlayed {
  position: string
  label: string
  percentage: number
}

export interface RoleFitItem {
  role: string
  fit: number
}

export interface TransferItem {
  date: string
  from: string
  fromLogo?: string
  to: string
  toLogo?: string
  fee: string
  feeNum?: number
  type: string
}

export interface NationalTeamLevel {
  level: string
  caps: number
  goals: number
  years: string
}

export interface SourceProvenance {
  playerInfo: string
  matchStats: string
  advancedMetrics: string
  detailedStats: string
  radarScores: string
  financialData: string
  heatmap: string
  shotmap: string
  clubHistory: string
  nationalTeam: string
}

// ─── Root DTO ───────────────────────────────────────────────────────────────

export interface PlayerDataJson {
  playerId: string
  scoutId: string
  generatedAt: string
  name: string
  firstName?: string
  lastName?: string
  age: number
  birthDate?: string
  height: number
  weight: number
  foot: string
  citizenship: string[]
  position: string
  positions: string[]
  /** null = not observed / unavailable; 0 is a valid shirt number only if evidence-backed */
  shirtNumber: number | null
  team: string
  league: string
  agent?: string
  imageUrl?: string
  marketValue?: string
  marketValueCurrency?: string
  contract: Contract
  injuries: Injury[]
  stats: Stats
  seasonStats: SeasonStat[]
  clubHistory: ClubHistoryItem[]
  nationalTeamHistory: NationalTeamItem[]
  radarScores: Record<string, number>
  overallScore: number
  potentialScore: number
  financialAnalysis: FinancialAnalysis
  aiPrediction: AiPrediction
  advancedMetrics: AdvancedMetrics
  detailedStats: DetailedStats
  topStats: Record<string, { total: number | null; percentile: number }>
  heatmap: HeatmapPoint[]
  shotmap: ShotmapPoint[]
  actions: ActionPoint[]
  mvHistory: MvHistoryItem[]
  /** null = not observed; [] = verified empty from evidence source */
  trophies: Trophy[] | null
  strengths: string[]
  weaknesses: string[]
  transferRecommendation: string
  scoutNotes: string
  teamColors?: TeamColors
  traits?: Traits
  provenance?: SourceProvenance
  nextMatch?: NextMatch
  sourceUrls?: Record<string, string>
  rawDataHashes?: string[]
  positionsPlayed?: PositionPlayed[] | null
  roleFit?: RoleFitItem[] | null
  transferHistory?: TransferItem[] | null
  nationalTeamLevels?: NationalTeamLevel[] | null
  contractDetail?: ContractDetail
  qaStatus?: { label: string; status: 'pass' | 'warn' | 'fail' }[]
}
