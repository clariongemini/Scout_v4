import { test, expect } from '@playwright/test'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { guardStatisticsPayload } from '@/lib/providers/adapters/sofascore/sofascore-guards'
import { extractStatistics, buildStatisticsObservations } from '@/lib/providers/adapters/sofascore/sofascore-extractor'
import { SofascoreError } from '@/lib/providers/adapters/sofascore/sofascore-errors'
import type { ScrapedStatisticsPayload } from '@/lib/providers/adapters/sofascore/sofascore-dto'

const PLAYER_ID = '824509'
const ADAPTER_DIR = join(process.cwd(), 'src/lib/providers/adapters/sofascore')

function loadRealPayload(): ScrapedStatisticsPayload {
  const dir = join(process.cwd(), '.scraped', PLAYER_ID)
  const files = readdirSync(dir).filter((f) => f.startsWith('statistics-') && f.endsWith('.json')).sort()
  return JSON.parse(readFileSync(join(dir, files[files.length - 1]), 'utf-8')) as ScrapedStatisticsPayload
}

function makeFixtureDir(payload: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), 's87-1-'))
  mkdirSync(join(dir, PLAYER_ID), { recursive: true })
  writeFileSync(join(dir, PLAYER_ID, `statistics-${Date.now()}.json`), JSON.stringify(payload), 'utf-8')
  return dir
}

test.describe('S8.7.1 DTO Shape Correction', () => {
  test('real .scraped/824509 statistics payload parses to team rows', () => {
    const extracted = extractStatistics(PLAYER_ID)
    expect(extracted).not.toBeNull()
    expect(extracted!.rowCount).toBeGreaterThanOrEqual(1)
    expect(extracted!.rawPayloadRef).toBe(`statistics/${PLAYER_ID}`)
    expect(extracted!.rows[0]).toHaveProperty('team')
    expect(extracted!.rows[0]).toHaveProperty('appearances')
    expect(extracted!.rows[0]).toHaveProperty('goals')
    expect(extracted!.rows[0]).toHaveProperty('debutTimestamp')
  })

  test('list shape passes the runtime guard', () => {
    const payload = loadRealPayload()
    expect(Array.isArray(payload.statistics)).toBe(true)
    const guarded = guardStatisticsPayload(payload)
    expect(guarded.statistics.length).toBe(payload.statistics.length)
  })

  test('empty statistics list passes the guard', () => {
    const guarded = guardStatisticsPayload({ statistics: [] })
    expect(guarded.statistics).toHaveLength(0)
  })

  test('malformed rows are rejected with a typed ProviderError', () => {
    const base = loadRealPayload()
    const cases: Array<{ label: string; mutate: (p: ScrapedStatisticsPayload) => unknown }> = [
      { label: 'string appearances', mutate: (p) => ({ statistics: [{ ...p.statistics[0], appearances: '83' }] }) },
      { label: 'missing team', mutate: (p) => ({ statistics: [{ ...p.statistics[0], team: undefined }] }) },
      { label: 'missing debutTimestamp', mutate: (p) => ({ statistics: [{ ...p.statistics[0], debutTimestamp: undefined }] }) },
      { label: 'null row', mutate: () => ({ statistics: [null] }) },
      { label: 'non-numeric goals', mutate: (p) => ({ statistics: [{ ...p.statistics[0], goals: null }] }) },
      { label: 'statistics as object', mutate: () => ({ statistics: { total: {} } }) },
      { label: 'statistics as string', mutate: () => ({ statistics: 'not-an-object' }) },
      { label: 'statistics missing', mutate: () => ({}) },
    ]
    for (const c of cases) {
      let thrown: unknown
      try {
        guardStatisticsPayload(c.mutate(base))
      } catch (err) {
        thrown = err
      }
      expect(thrown, `case '${c.label}' must be rejected`).toBeInstanceOf(SofascoreError)
    }
  })

  test('legacy object-shape statistics payload is rejected (no legacy union kept)', () => {
    const legacy = { statistics: { total: { appearances: 1 }, average: {} } }
    let thrown: unknown
    try {
      guardStatisticsPayload(legacy)
    } catch (err) {
      thrown = err
    }
    expect(thrown).toBeInstanceOf(SofascoreError)
  })

  test('unknown fields are preserved in the raw payload through guard and extraction', () => {
    const real = loadRealPayload()
    const first = real.statistics[0]
    const enriched: ScrapedStatisticsPayload = {
      statistics: [{ ...first, unknownField: { nested: true }, extra: 'kept' }],
      extraTopLevel: 42,
    }

    const fixtureDir = makeFixtureDir(enriched)
    try {
      const before = readFileSync(join(fixtureDir, PLAYER_ID, readdirSync(join(fixtureDir, PLAYER_ID))[0]), 'utf-8')
      const extracted = extractStatistics(PLAYER_ID, fixtureDir)
      const after = readFileSync(join(fixtureDir, PLAYER_ID, readdirSync(join(fixtureDir, PLAYER_ID))[0]), 'utf-8')
      expect(before).toBe(after)

      expect(extracted).not.toBeNull()
      expect(extracted!.rows[0].unknownField).toEqual({ nested: true })
      expect(extracted!.rows[0].extra).toBe('kept')
    } finally {
      rmSync(fixtureDir, { recursive: true, force: true })
    }
  })

  test('extraction does not return null for real data', () => {
    expect(extractStatistics(PLAYER_ID)).not.toBeNull()
    expect(extractStatistics(PLAYER_ID)!.rowCount).toBe(1)
  })

  test('canonical observations are produced from real rows', () => {
    const extracted = extractStatistics(PLAYER_ID)
    expect(extracted).not.toBeNull()
    const observations = buildStatisticsObservations(extracted!, {
      runId: 'run-1',
      canonicalPlayerId: '31826',
      providerPlayerId: PLAYER_ID,
      fetchedAt: '2026-07-31T00:00:00.000Z',
    })

    const fields = observations.map((o) => o.canonicalField)
    expect(fields).toContain('matchAppearances')
    expect(fields).toContain('goals')
    expect(fields.length).toBe(2)

    const appearances = observations.find((o) => o.canonicalField === 'matchAppearances')
    const goals = observations.find((o) => o.canonicalField === 'goals')
    expect(appearances!.value).toBe(83)
    expect(goals!.value).toBe(0)
    expect(appearances!.valueType).toBe('number')
    expect(appearances!.normalizationVersion).toBe('1.0')
    expect(appearances!.confidence).toBe(1)
    expect(appearances!.status).toBe('VALID')
    expect(appearances!.rawPayloadRef).toBe(`statistics/${PLAYER_ID}`)
  })

  test('empty list is distinct from unavailable', () => {
    const emptyFixture = makeFixtureDir({ statistics: [] })
    try {
      const empty = extractStatistics(PLAYER_ID, emptyFixture)
      expect(empty).not.toBeNull()
      expect(empty!.rowCount).toBe(0)
      expect(buildStatisticsObservations(empty!, {
        runId: 'run-1',
        canonicalPlayerId: '31826',
        providerPlayerId: PLAYER_ID,
        fetchedAt: '2026-07-31T00:00:00.000Z',
      })).toHaveLength(0)
    } finally {
      rmSync(emptyFixture, { recursive: true, force: true })
    }

    expect(extractStatistics('no-such-player-999')).toBeNull()

    const malformedFixture = makeFixtureDir({ statistics: [{ team: null }] })
    try {
      let thrown: unknown
      try {
        extractStatistics(PLAYER_ID, malformedFixture)
      } catch (err) {
        thrown = err
      }
      expect(thrown).toBeInstanceOf(SofascoreError)
    } finally {
      rmSync(malformedFixture, { recursive: true, force: true })
    }
  })

  test('no benchmark/scoring imports added to the Sofascore adapter sources', () => {
    const tokens = ['BENCHMARKS', 'scoreToPercentile', 'percentile', 'stats-aggregator', 'benchmark']
    const files = readdirSync(ADAPTER_DIR).filter((f) => f.endsWith('.ts'))
    expect(files.length).toBeGreaterThan(0)
    const problems: string[] = []
    for (const file of files) {
      const content = readFileSync(join(ADAPTER_DIR, file), 'utf-8')
      for (const token of tokens) {
        if (content.includes(token)) problems.push(`${file} references '${token}'`)
      }
    }
    expect(problems).toEqual([])
  })

  test('evidence dir remains parseable after regeneration', () => {
    const dir = join(process.cwd(), '.opencode', 'evidence', 's8.7')
    const manifest = join(dir, 'evidence-manifest.json')
    expect(existsSync(manifest)).toBe(true)
    const parsed = JSON.parse(readFileSync(manifest, 'utf-8')) as { corrections?: unknown[]; files?: unknown[] }
    expect(parsed.corrections).toBeDefined()
    expect(parsed.files!.length).toBeGreaterThanOrEqual(9)
  })
})
