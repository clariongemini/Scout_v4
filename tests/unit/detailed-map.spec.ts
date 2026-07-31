import { test, expect } from '@playwright/test'
import { readFileSync } from 'fs'

// Keys used by grids via t(obj, key)
const gridKeys: Record<string, string[]> = {
  GKAdvanced: ['saves', 'shots_on_target_against', 'penalty_saves', 'psxg', 'save_percentage', 'psxg_minus_ga', 'clean_sheets', 'successful_passes', 'successful_passes_accuracy', 'long_balls_accurate', 'long_ball_succeeeded_accuracy', 'passes_into_box', 'goal_kicks', 'claims', 'punches', 'aerials_won', 'aerials_won_percent'],
  Attacking: ['shots', 'shots_on_target', 'penalties_scored', 'headers', 'through_balls', 'key_passes', 'total_passes', 'accurate_passes', 'dispossessed', 'goals', 'assists'],
  Defensive: ['progressive_passes', 'long_balls', 'accurate_long_balls', 'total_passes', 'accurate_passes', 'touches', 'aerials_won', 'aerials_won_percent', 'duel_won', 'ball_recoveries', 'tackles', 'interceptions', 'clearances', 'blocks'],
  Wide: ['crosses', 'accurate_crosses', 'key_passes', 'goals', 'assists', 'shots', 'shots_on_target', 'successful_dribbles', 'touches', 'carries', 'dispossessed', 'tackles', 'interceptions', 'ball_recoveries'],
}

const COMPUTED = new Set(['pass_accuracy', 'aerials_won_percent'])

test.describe('DETAILED_MAP alignment', () => {
  const source = readFileSync('src/lib/data/stats-aggregator.ts', 'utf-8')
  const targetKeys = new Set<string>()
  const targetRe = /target:\s*'([^']+)'/g
  let m: RegExpExecArray | null
  while ((m = targetRe.exec(source)) !== null) {
    targetKeys.add(m[1])
  }

  for (const [grid, keys] of Object.entries(gridKeys)) {
    test(`${grid} grid keys have DETAILED_MAP targets`, () => {
      const missing = keys.filter(k => !targetKeys.has(k) && !COMPUTED.has(k))
      expect(missing).toEqual([])
    })
  }
})
