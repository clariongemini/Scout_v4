import { buildAdvancedMetrics } from '@/lib/data/stats-aggregator'
import type { AdvancedMetrics, DetailedStats } from '@/types/report'

export const SAVING_KEYS = new Set([
  'saves', 'goals_conceded', 'clean_sheets', 'penalty_saves',
  'save_percentage', 'psxg', 'psxg_minus_ga', 'shots_on_target_against',
])

export const PASSING_KEYS = new Set([
  'successful_passes', 'successful_passes_accuracy', 'long_balls_accurate',
  'long_ball_succeeeded_accuracy', 'passes_into_box', 'goal_kicks', 'throws',
])

export const POSSESSION_KEYS = new Set([
  'aerials_won', 'aerials_won_percent', 'touches', 'claims',
  'punches', 'sweeper_actions', 'duel_won',
])

export const DISCIPLINE_KEYS = new Set(['yellow_cards', 'red_cards'])

export const ADVANCED_KEYS = new Set([
  'psxgGa', 'crossClaimingPct', 'launchPct', 'sweeperActionsOutsideBox',
  'passUnderPressure', 'goalKickAccuracy', 'throwsAccurate',
  'defensiveActionsOutsideBox', 'avgGoalKickDistance', 'maxSpeedKmH',
  'avgDistanceCoveredKm', 'penaltySaveRatio', 'claimSuccessRate',
])

export function enrichWithSofascore(
  target: { advancedMetrics: AdvancedMetrics; detailedStats: DetailedStats },
  playerId: string,
  position: string
): void {
  const { advancedMetrics: sa, detailedStats: sd } = buildAdvancedMetrics(playerId, position)

  for (const [key, val] of Object.entries(sa)) {
    if (val == null) continue
    const existing = target.advancedMetrics[key as keyof AdvancedMetrics]
    if (existing == null) {
      target.advancedMetrics[key] = val
    }
  }

  for (const [group, stats] of Object.entries(sd)) {
    const groupKey = group as keyof DetailedStats
    const existingGroup = target.detailedStats[groupKey]
    if (!existingGroup) {
      target.detailedStats[groupKey] = stats as unknown as Record<string, { total: number; percentile: number }>
    } else {
      for (const [statKey, statVal] of Object.entries(stats as Record<string, { total: number; percentile: number }>)) {
        if (statVal == null) continue
        const existingEntry = (existingGroup as Record<string, { total: number; percentile: number }>)[statKey]
        if (existingEntry == null) {
          (existingGroup as Record<string, { total: number; percentile: number }>)[statKey] = statVal
        }
      }
    }
  }
}
