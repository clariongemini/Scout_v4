import { readFileSync, readdirSync, existsSync } from 'fs'
import { join } from 'path'
import type { AdvancedMetrics, DetailedStats } from '@/types/report'
import { SOFASCORE_ID_MAP } from '@/lib/report-data/player-registry'

const SCRAPED = join(process.cwd(), '.scraped')

const PEAK_STATS = new Set([
  'topSpeed', 'rating', 'bestBallCarryProgression',
])

export interface AggregatedStats {
  per90: Record<string, number>
  totals: Record<string, number>
  peaks: Record<string, number>
  matchCount: number
  totalMinutes: number
}

export function aggregateMatchStats(playerId: string): AggregatedStats | null {
  const sid = SOFASCORE_ID_MAP[playerId]
  if (!sid) return null

  const eventsDir = join(SCRAPED, String(sid), 'events')
  if (!existsSync(eventsDir)) return null

  try {
    const eventDirs = readdirSync(eventsDir).filter(d => /^\d+$/.test(d))
    const allStats: Record<string, number[]> = {}
    let matchCount = 0

    for (const eid of eventDirs) {
      const statFile = join(eventsDir, eid, 'statistics.json')
      if (!existsSync(statFile)) continue

      const raw = readFileSync(statFile, 'utf-8')
      const parsed = JSON.parse(raw)
      const stats = parsed.statistics
      if (!stats || typeof stats !== 'object') continue

      const mins = stats.minutesPlayed ?? 90
      if (mins < 1) continue
      matchCount++

      for (const [key, value] of Object.entries(stats)) {
        if (key === 'statisticsType' || key === 'ratingVersions') continue
        if (typeof value !== 'number') continue
        if (!allStats[key]) allStats[key] = []
        allStats[key].push(value as number)
      }
    }

    if (matchCount === 0) return null

    const totals: Record<string, number> = {}
    const peaks: Record<string, number> = {}
    let totalMinutes = 0

    for (const [key, values] of Object.entries(allStats)) {
      const sum = values.reduce((a, b) => a + b, 0)
      totals[key] = sum
      peaks[key] = Math.max(...values)
    }

    totalMinutes = totals.minutesPlayed ?? 0

    const per90: Record<string, number> = {}
    for (const [key, sum] of Object.entries(totals)) {
      if (key === 'minutesPlayed') {
        per90[key] = sum
      } else if (PEAK_STATS.has(key)) {
        per90[key] = peaks[key]
      } else {
        per90[key] = totalMinutes > 0 ? (sum / totalMinutes) * 90 : 0
      }
    }

    return { per90, totals, peaks, matchCount, totalMinutes }
  } catch {
    return null
  }
}

// ─── Config: raw Sofascore key → grid-expected detailedStats entries ───
const DETAILED_MAP: Record<string, Array<{ group: string; target: string }>> = {
  saves: [{ group: 'saving', target: 'saves' }],
  savedShotsFromInsideTheBox: [{ group: 'saving', target: 'shots_on_target_against' }],
  goalsPrevented: [{ group: 'saving', target: 'psxg' }],
  penaltySave: [{ group: 'saving', target: 'penalty_saves' }],
  savePercentage: [{ group: 'saving', target: 'save_percentage' }],
  psxgMinusGa: [{ group: 'saving', target: 'psxg_minus_ga' }],
  cleanSheet: [{ group: 'saving', target: 'clean_sheets' }],

  totalPass: [
    { group: 'passing', target: 'successful_passes' },
    { group: 'passing', target: 'total_passes' },
  ],
  accuratePass: [
    { group: 'passing', target: 'successful_passes_accuracy' },
    { group: 'passing', target: 'accurate_passes' },
  ],
  totalLongBalls: [
    { group: 'passing', target: 'long_balls_accurate' },
    { group: 'passing', target: 'long_balls' },
  ],
  accurateLongBalls: [
    { group: 'passing', target: 'long_ball_succeeeded_accuracy' },
    { group: 'passing', target: 'accurate_long_balls' },
  ],
  totalCross: [
    { group: 'passing', target: 'crosses' },
  ],
  accurateCross: [
    { group: 'passing', target: 'accurate_crosses' },
  ],
  keyPass: [{ group: 'passing', target: 'key_passes' }],
  passIntoBox: [{ group: 'passing', target: 'passes_into_box' }],
  goalKick: [{ group: 'passing', target: 'goal_kicks' }],
  accurateThroughBall: [{ group: 'passing', target: 'through_balls' }],
  progressivePass: [{ group: 'passing', target: 'progressive_passes' }],

  wonTackle: [{ group: 'defensive', target: 'tackles' }],
  interceptionWon: [{ group: 'defensive', target: 'interceptions' }],
  totalClearance: [{ group: 'defensive', target: 'clearances' }],
  blockedScoringAttempt: [{ group: 'defensive', target: 'blocks' }],
  aerialWon: [
    { group: 'defensive', target: 'aerials_won' },
    { group: 'possession', target: 'aerials_won' },
  ],
  duelWon: [{ group: 'defensive', target: 'duel_won' }],
  ballRecovery: [{ group: 'defensive', target: 'ball_recoveries' }],

  touches: [{ group: 'possession', target: 'touches' }],
  ballCarriesCount: [{ group: 'possession', target: 'carries' }],
  progressiveBallCarriesCount: [{ group: 'possession', target: 'progressive_carries' }],
  dispossessed: [{ group: 'possession', target: 'dispossessed' }],
  punches: [{ group: 'possession', target: 'punches' }],
  claim: [{ group: 'possession', target: 'claims' }],
  successfulDribble: [{ group: 'possession', target: 'successful_dribbles' }],

  goals: [{ group: 'attacking', target: 'goals' }],
  goalAssist: [{ group: 'attacking', target: 'assists' }],
  totalShots: [{ group: 'attacking', target: 'shots' }],
  onTargetScoringAttempt: [{ group: 'attacking', target: 'shots_on_target' }],
  penaltyGoal: [{ group: 'attacking', target: 'penalties_scored' }],
  headerGoal: [{ group: 'attacking', target: 'headers' }],

  fouls: [{ group: 'discipline', target: 'fouls' }],
  totalOffside: [{ group: 'discipline', target: 'offsides' }],
}

// ─── Config: raw Sofascore key → advancedMetrics key ───
interface AdvancedConfigEntry {
  rawKey: string
  targetKey: string
  valueType: 'per90' | 'peak' | 'total'
  shape: 'number' | 'object'
  position?: 'GK' | 'outfield'
}

const ADVANCED_CONFIG: AdvancedConfigEntry[] = [
  // Physical (for all positions)
  { rawKey: 'topSpeed', targetKey: 'max_speed_kmh', valueType: 'peak', shape: 'object' },
  { rawKey: 'kilometersCovered', targetKey: 'distance_covered_per_90', valueType: 'per90', shape: 'object' },
  { rawKey: 'numberOfSprints', targetKey: 'sprints_per_90', valueType: 'per90', shape: 'object' },
  // Also camelCase aliases for GK grid direct access
  { rawKey: 'topSpeed', targetKey: 'maxSpeedKmH', valueType: 'peak', shape: 'number' },
  { rawKey: 'kilometersCovered', targetKey: 'avgDistanceCoveredKm', valueType: 'per90', shape: 'number' },

  // GK-specific
  { rawKey: 'goalsPrevented', targetKey: 'psxgGa', valueType: 'total', shape: 'object', position: 'GK' },
  { rawKey: 'accurateKeeperSweeper', targetKey: 'sweeperActionsOutsideBox', valueType: 'total', shape: 'object', position: 'GK' },
  { rawKey: 'goodHighClaim', targetKey: 'crossClaimingPct', valueType: 'total', shape: 'object', position: 'GK' },
  { rawKey: 'punches', targetKey: 'claimSuccessRate', valueType: 'per90', shape: 'object', position: 'GK' },

  // Outfield per-90
  { rawKey: 'expectedGoals', targetKey: 'xg_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'expectedAssists', targetKey: 'xa_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'wonTackle', targetKey: 'tackles_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'interceptionWon', targetKey: 'interceptions_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'totalClearance', targetKey: 'clearances_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'blockedScoringAttempt', targetKey: 'blocks_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'ballRecovery', targetKey: 'ball_recoveries_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'progressiveBallCarriesCount', targetKey: 'progressive_carries_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'totalCross', targetKey: 'crosses_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'totalShots', targetKey: 'shots_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'keyPass', targetKey: 'key_passes_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'goals', targetKey: 'goals_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'goalAssist', targetKey: 'assists_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'metersCoveredSprintingKm', targetKey: 'sprint_distance_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
  { rawKey: 'touches', targetKey: 'box_touches_per_90', valueType: 'per90', shape: 'object', position: 'outfield' },
]

const BENCHMARKS: Record<string, [number, number]> = {
  // Saving
  saves: [0, 6],
  shots_on_target_against: [0, 5],
  psxg: [-1, 2],

  // Passing
  successful_passes: [0, 60],
  successful_passes_accuracy: [0, 50],
  total_passes: [0, 60],
  accurate_passes: [0, 50],
  long_balls_accurate: [0, 25],
  long_ball_succeeeded_accuracy: [0, 12],
  long_balls: [0, 25],
  accurate_long_balls: [0, 12],
  crosses: [0, 15],
  accurate_crosses: [0, 6],
  key_passes: [0, 4],
  pass_accuracy: [50, 95],

  // Defensive
  tackles: [0, 5],
  interceptions: [0, 4],
  clearances: [0, 8],
  blocks: [0, 2],
  aerials_won: [0, 5],
  aerials_won_percent: [30, 90],
  duel_won: [0, 10],
  ball_recoveries: [0, 12],

  // Possession
  touches: [0, 100],
  carries: [0, 50],
  progressive_carries: [0, 10],
  dispossessed: [0, 3],
  punches: [0, 4],

  // Attacking
  goals: [0, 2],
  assists: [0, 2],
  shots: [0, 5],
  shots_on_target: [0, 3],

  // Discipline
  fouls: [0, 3],
  offsides: [0, 2],
}

function scoreToPercentile(value: number, key: string): number {
  const range = BENCHMARKS[key]
  if (!range) return 50
  const rangeSize = range[1] - range[0]
  if (rangeSize <= 0) return 50
  const clamped = Math.max(range[0], Math.min(range[1], value))
  const raw = ((clamped - range[0]) / rangeSize) * 100
  return Math.max(0, Math.min(100, Math.round(raw)))
}

function normalizePosition(pos: string): string {
  const lower = pos.toLowerCase()
  if (lower === 'gk' || lower === 'kaleci' || lower === 'goalkeeper') return 'GK'
  return 'OUTFIELD'
}

export function buildAdvancedMetrics(
  playerId: string,
  position: string
): { advancedMetrics: AdvancedMetrics; detailedStats: DetailedStats } {
  const pos = normalizePosition(position)
  const agg = aggregateMatchStats(playerId)
  const advancedMetrics: AdvancedMetrics = {}
  const detailedStats: DetailedStats = {}
  if (!agg) return { advancedMetrics, detailedStats }

  const { per90, totals, peaks } = agg

  // ── Build detailedStats from raw key mappings ──
  const groupBuckets: Record<string, Record<string, { total: number; percentile: number }>> = {}

  for (const [rawKey, mappings] of Object.entries(DETAILED_MAP)) {
    const rawTotal = totals[rawKey]
    if (rawTotal == null) continue

    const rawPer90 = per90[rawKey] ?? 0

    for (const { group, target } of mappings) {
      if (!groupBuckets[group]) groupBuckets[group] = {}

      const isPer90Display = ['psxg'].includes(target)
      const displayVal = isPer90Display
        ? (Number.isFinite(rawPer90) ? Math.round(rawPer90 * 100) / 100 : 0)
        : (Number.isFinite(rawTotal) ? Math.round(rawTotal) : 0)

      const pct = Number.isFinite(rawPer90) ? scoreToPercentile(rawPer90, target) : 50
      groupBuckets[group][target] = { total: displayVal, percentile: pct }
    }
  }

  // ── Computed detailedStats entries ──
  // pass_accuracy = accuratePass / totalPass * 100
  if (totals.accuratePass != null && totals.totalPass != null && totals.totalPass > 0) {
    const acc = Math.round((totals.accuratePass / totals.totalPass) * 1000) / 10
    const grp = groupBuckets['passing'] ??= {}
    grp['pass_accuracy'] = {
      total: acc,
      percentile: scoreToPercentile(acc, 'pass_accuracy'),
    }
  }

  // aerials_won_percent = aerialWon / (aerialWon + aerialLost) * 100
  if (totals.aerialWon != null && totals.aerialLost != null) {
    const total = totals.aerialWon + totals.aerialLost
    if (total > 0) {
      const pct = Math.round((totals.aerialWon / total) * 1000) / 10
      const grp = groupBuckets['defensive'] ??= {}
      const possessionGrp = groupBuckets['possession'] ??= {}
      const entry = { total: pct, percentile: scoreToPercentile(pct, 'aerials_won_percent') }
      grp['aerials_won_percent'] = entry
      possessionGrp['aerials_won_percent'] = entry
    }
  }

  // Flush groupBuckets into detailedStats
  for (const [groupName, entries] of Object.entries(groupBuckets)) {
    ;(detailedStats as Record<string, unknown>)[groupName] = entries
  }

  // ── Build advancedMetrics ──
  for (const cfg of ADVANCED_CONFIG) {
    if (cfg.position === 'GK' && pos !== 'GK') continue
    if (cfg.position === 'outfield' && pos === 'GK') continue

    let rawValue: number | undefined
    if (cfg.valueType === 'per90') rawValue = per90[cfg.rawKey]
    else if (cfg.valueType === 'peak') rawValue = peaks[cfg.rawKey]
    else rawValue = totals[cfg.rawKey]

    if (rawValue == null) continue

    if (cfg.shape === 'number') {
      ;(advancedMetrics as Record<string, unknown>)[cfg.targetKey] = Math.round(rawValue * 100) / 100
    } else {
      const pct = scoreToPercentile(rawValue, cfg.targetKey)
      ;(advancedMetrics as Record<string, unknown>)[cfg.targetKey] = { total: Math.round(rawValue * 100) / 100, percentile: pct }
    }
  }

  // ── Computed advancedMetrics ──
  // aerial_duel_win_pct
  if (pos !== 'GK' && totals.aerialWon != null && totals.aerialLost != null) {
    const total = totals.aerialWon + totals.aerialLost
    if (total > 0) {
      const pct = Math.round((totals.aerialWon / total) * 1000) / 10
      ;(advancedMetrics as Record<string, unknown>)['aerial_duel_win_pct'] = {
        percentage: pct,
        percentile: scoreToPercentile(pct, 'aerials_won_percent'),
      }
    }
  }

  // duel_win_pct
  if (pos !== 'GK' && totals.duelWon != null && totals.duelLost != null) {
    const total = totals.duelWon + totals.duelLost
    if (total > 0) {
      const pct = Math.round((totals.duelWon / total) * 1000) / 10
      ;(advancedMetrics as Record<string, unknown>)['duel_win_pct'] = {
        percentage: pct,
        percentile: scoreToPercentile(pct, 'aerials_won_percent'),
      }
    }
  }

  // shot_accuracy_pct = onTargetScoringAttempt / totalShots * 100
  if (pos !== 'GK' && totals.onTargetScoringAttempt != null && totals.totalShots != null && totals.totalShots > 0) {
    const pct = Math.round((totals.onTargetScoringAttempt / totals.totalShots) * 1000) / 10
    ;(advancedMetrics as Record<string, unknown>)['shot_accuracy_pct'] = {
      percentage: pct,
      percentile: scoreToPercentile(pct, 'aerials_won_percent'),
    }
    // conversion_rate_pct = goals / totalShots * 100
    if (totals.goals != null) {
      const convPct = Math.round((totals.goals / totals.totalShots) * 1000) / 10
      ;(advancedMetrics as Record<string, unknown>)['conversion_rate_pct'] = {
        percentage: convPct,
        percentile: scoreToPercentile(convPct, 'aerials_won_percent'),
      }
    }
    // xg_per_shot = expectedGoals / totalShots
    if (totals.expectedGoals != null) {
      const xgPerShot = Math.round((totals.expectedGoals / totals.totalShots) * 1000) / 1000
      ;(advancedMetrics as Record<string, unknown>)['xg_per_shot'] = {
        total: xgPerShot,
        percentile: scoreToPercentile(xgPerShot * 100, 'aerials_won_percent'),
      }
    }
  }

  // cross_accuracy_pct = accurateCross / totalCross * 100
  if (totals.accurateCross != null && totals.totalCross != null && totals.totalCross > 0) {
    const pct = Math.round((totals.accurateCross / totals.totalCross) * 1000) / 10
    ;(advancedMetrics as Record<string, unknown>)['cross_accuracy_pct'] = {
      percentage: pct,
      percentile: scoreToPercentile(pct, 'aerials_won_percent'),
    }
  }

  // GK-specific psxgGa — already handled by ADVANCED_CONFIG for goalsPrevented → psxgGa
  // GK launchPct = accurateLongBalls / totalLongBalls * 100
  if (pos === 'GK' && totals.accurateLongBalls != null && totals.totalLongBalls != null && totals.totalLongBalls > 0) {
    const pct = Math.round((totals.accurateLongBalls / totals.totalLongBalls) * 1000) / 10
    ;(advancedMetrics as Record<string, unknown>)['launchPct'] = {
      percentage: pct,
      percentile: scoreToPercentile(pct, 'aerials_won_percent'),
    }
  }

  // GK penaltySaveRatio — from saves
  if (pos === 'GK' && totals.saves != null) {
    const faced = Math.round(totals.saves + (totals.savedShotsFromInsideTheBox ?? 0))
    ;(advancedMetrics as Record<string, unknown>)['penaltySaveRatio'] = {
      saved: Math.round(totals.saves),
      faced: Math.max(faced, 1),
      percentage: Math.round((totals.saves / Math.max(faced, 1)) * 100),
      percentile: scoreToPercentile(per90.saves ?? 0, 'saves'),
    }
  }

  // GK crossClaimingPct — from goodHighClaim
  if (pos === 'GK' && totals.goodHighClaim != null) {
    ;(advancedMetrics as Record<string, unknown>)['crossClaimingPct'] = {
      percentage: Math.round((per90.goodHighClaim ?? 0) * 100) / 100,
      attempted: Math.round(totals.goodHighClaim),
      successful: Math.round(totals.goodHighClaim),
      percentile: scoreToPercentile(per90.goodHighClaim ?? 0, 'saves'),
    }
  }

  // GK sweeperActionsOutsideBox — from accurateKeeperSweeper
  if (pos === 'GK' && totals.accurateKeeperSweeper != null) {
    ;(advancedMetrics as Record<string, unknown>)['sweeperActionsOutsideBox'] = {
      total: Math.round(totals.accurateKeeperSweeper),
      perMatch: Math.round((per90.accurateKeeperSweeper ?? 0) * 100) / 100,
      percentile: scoreToPercentile(per90.accurateKeeperSweeper ?? 0, 'saves'),
    }
  }

  // GK claimSuccessRate — from punches (proxy for claim-related action)
  if (pos === 'GK' && totals.punches != null) {
    ;(advancedMetrics as Record<string, unknown>)['claimSuccessRate'] = {
      percentage: Math.round((per90.punches ?? 0) * 100) / 100,
      percentile: scoreToPercentile(per90.punches ?? 0, 'punches'),
    }
  }

  return { advancedMetrics, detailedStats }
}
