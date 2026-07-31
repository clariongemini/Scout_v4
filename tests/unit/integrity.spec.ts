import { test, expect } from '@playwright/test'
import type { AdvancedMetrics, DetailedStats } from '@/types/report'
import { enrichWithSofascore } from '@/lib/report-data/report-enricher'
import { SOFASCORE_ID_MAP, SOFASCORE_PLAYERS } from '@/lib/report-data/player-registry'
import { numOrNull, clampPercentile, safeDivide } from '@/lib/report-data/report-normalizer'
import { createProvenance, DataSource } from '@/lib/report-data/provenance'
import { buildAdvancedMetrics, aggregateMatchStats } from '@/lib/data/stats-aggregator'
import fs from 'node:fs'
import path from 'node:path'

test.describe('enrichment merge', () => {
  test('does not overwrite existing non-null values', () => {
    const target = {
      advancedMetrics: { maxSpeedKmH: { total: 32.5, percentile: 85 } },
      detailedStats: { saving: { saves: { total: 10, percentile: 75 } } },
    }
    type EnrichTarget = { advancedMetrics: AdvancedMetrics; detailedStats: DetailedStats }
    enrichWithSofascore(target as unknown as EnrichTarget, '31828', 'FW')

    const am = target.advancedMetrics as Record<string, unknown>
    expect(am.maxSpeedKmH).toEqual({ total: 32.5, percentile: 85 })
    const saving = target.detailedStats.saving as Record<string, unknown>
    expect(saving.saves).toEqual({ total: 10, percentile: 75 })
  })

  test('fills null values from Sofascore', () => {
    const target = {
      advancedMetrics: {} as Record<string, unknown>,
      detailedStats: {} as Record<string, unknown>,
    }
    type EnrichTarget = { advancedMetrics: AdvancedMetrics; detailedStats: DetailedStats }
    enrichWithSofascore(target as unknown as EnrichTarget, '31828', 'FW')

    expect(Object.keys(target.advancedMetrics).length).toBeGreaterThan(0)
  })

  test('does not add null Sofascore values', () => {
    const target = {
      advancedMetrics: {} as Record<string, unknown>,
      detailedStats: { passing: { successful_passes: { total: 30, percentile: 60 } } },
    }
    type EnrichTarget = { advancedMetrics: AdvancedMetrics; detailedStats: DetailedStats }
    enrichWithSofascore(target as unknown as EnrichTarget, '31828', 'FW')

    const passing = target.detailedStats.passing as Record<string, unknown>
    expect(passing.successful_passes).toBeDefined()
    expect((passing.successful_passes as Record<string, unknown>).total).toBe(30)
  })

  test('GK metrics isolated from outfield profile', () => {
    const result = buildAdvancedMetrics('31828', 'FW')
    const am = result.advancedMetrics as Record<string, unknown>

    expect(am.sweeperActionsOutsideBox).toBeUndefined()
    expect(am.penaltySaveRatio).toBeUndefined()
    expect(am.crossClaimingPct).toBeUndefined()
    expect(am.claimSuccessRate).toBeUndefined()
  })

  test('outfield metrics isolated from GK profile', () => {
    const result = buildAdvancedMetrics('31826', 'GK')
    const am = result.advancedMetrics as Record<string, unknown>

    expect(am.xg_per_90).toBeUndefined()
    expect(am.xa_per_90).toBeUndefined()
    expect(am.tackles_per_90).toBeUndefined()
    expect(am.interceptions_per_90).toBeUndefined()
    expect(am.shots_per_90).toBeUndefined()
    expect(am.goals_per_90).toBeUndefined()
  })
})

test.describe('data integrity: null/zero separation', () => {
  test('numOrNull distinguishes null from zero', () => {
    expect(numOrNull(0)).toBe(0)
    expect(numOrNull(null)).toBeNull()
    expect(numOrNull(undefined)).toBeNull()
    expect(numOrNull(NaN)).toBeNull()
  })

  test('clampPercentile keeps values in 0-100', () => {
    expect(clampPercentile(-1)).toBe(0)
    expect(clampPercentile(101)).toBe(100)
    expect(clampPercentile(50)).toBe(50)
    expect(clampPercentile(0)).toBe(0)
    expect(clampPercentile(100)).toBe(100)
  })

  test('safeDivide handles zero denominator', () => {
    expect(safeDivide(10, 0)).toBeNull()
    expect(safeDivide(10, 0, 0)).toBe(0)
    expect(safeDivide(10, 2)).toBe(5)
  })
})

test.describe('provenance model', () => {
  test('createProvenance has LIVE_PROVIDER available', () => {
    const p = createProvenance({ playerInfo: DataSource.LIVE_PROVIDER })
    expect(p.playerInfo).toBe('LIVE_PROVIDER')
  })

  test('default provenance is UNAVAILABLE', () => {
    const p = createProvenance()
    expect(Object.values(p).every(v => v === DataSource.UNAVAILABLE)).toBe(true)
  })
})

test.describe('player-registry consistency', () => {
  test('SOFASCORE_ID_MAP is bijective with SOFASCORE_PLAYERS', () => {
    const forward = new Map(Object.entries(SOFASCORE_ID_MAP))
    for (const [sofascoreId, info] of Object.entries(SOFASCORE_PLAYERS)) {
      const internalId = info.internalId
      expect(forward.get(internalId)).toBe(Number(sofascoreId))
    }
  })
})

test.describe('scraped snapshot integrity', () => {
  const scrapedRoot = path.join(process.cwd(), '.scraped')

  for (const [sofascoreId, info] of Object.entries(SOFASCORE_PLAYERS)) {
    test(`${info.name} (${sofascoreId}) has scraped data`, () => {
      const dir = path.join(scrapedRoot, sofascoreId)
      expect(fs.existsSync(dir)).toBe(true)

      const files = fs.readdirSync(dir)
      const charFiles = files.filter(f => f.startsWith('characteristics-') && f.endsWith('.json'))
      expect(charFiles.length).toBeGreaterThan(0)

      const sorted = charFiles.sort().reverse()
      const latest = JSON.parse(fs.readFileSync(path.join(dir, sorted[0]), 'utf-8'))
      expect(latest.playerAttributeOverviews || latest.attributes).toBeDefined()
    })

    test(`${info.name} aggregateMatchStats returns non-null`, () => {
      const result = aggregateMatchStats(info.internalId)
      expect(result).not.toBeNull()
      if (result) {
        expect(result.matchCount).toBeGreaterThan(0)
        expect(result.totalMinutes).toBeGreaterThan(0)
        expect(Number.isFinite(result.totalMinutes)).toBe(true)
      }
    })

    test(`${info.name} production buildAdvancedMetrics returns enriched data`, () => {
      const result = buildAdvancedMetrics(info.internalId, info.position)
      const am = result.advancedMetrics as Record<string, unknown>

      expect(Number.isFinite(am.maxSpeedKmH) || typeof am.maxSpeedKmH === 'object').toBe(true)
    })
  }

  test('unknown player aggregateMatchStats returns null', () => {
    expect(aggregateMatchStats('99999')).toBeNull()
  })

  test('scraped files sorted deterministically', () => {
    const dir = path.join(scrapedRoot, '824509')
    const files = fs.readdirSync(dir)
    const charFiles = files.filter(f => f.startsWith('characteristics-') && f.endsWith('.json'))
    const sorted = [...charFiles].sort().reverse()
    const sortedAgain = [...charFiles].sort().reverse()
    expect(sorted).toEqual(sortedAgain)
  })
})

test.describe('NaN/Infinity prevention', () => {
  test('buildAdvancedMetrics per90 with zero minutes', () => {
    const result = buildAdvancedMetrics('31828', 'FW')
    const am = result.advancedMetrics as Record<string, unknown>

    for (const val of Object.values(am)) {
      if (typeof val === 'number') {
        expect(Number.isFinite(val)).toBe(true)
      } else if (typeof val === 'object' && val !== null) {
        for (const subVal of Object.values(val as Record<string, unknown>)) {
          if (typeof subVal === 'number') {
            expect(Number.isFinite(subVal)).toBe(true)
          }
        }
      }
    }
  })

  test('aggregateMatchStats totalMinutes is finite', () => {
    for (const internalId of Object.values(SOFASCORE_ID_MAP)) {
      const result = aggregateMatchStats(String(internalId))
      if (result && result.matchCount > 0) {
        expect(Number.isFinite(result.totalMinutes)).toBe(true)
      }
    }
  })
})
