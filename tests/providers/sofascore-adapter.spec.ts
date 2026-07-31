import { test, expect } from '@playwright/test'
import { SofascoreAdapter } from '../../src/lib/providers/adapters/sofascore/sofascore-adapter'
import { SOFASCORE_CAPABILITIES } from '../../src/lib/providers/adapters/sofascore/sofascore-capabilities'
import { SOFASCORE_FIELD_MAP } from '../../src/lib/providers/adapters/sofascore/sofascore-field-map'
import type { ProviderCapability } from '../../src/types/provider'
import fs from 'node:fs'
import path from 'node:path'

const adapter = new SofascoreAdapter()

// ── Adapter Contract ──────────────────────────────────────────────────────

test('adapter name is sofascore', () => {
  expect(adapter.name).toBe('sofascore')
})

test('adapter has expected capabilities', () => {
  const expected: ProviderCapability[] = [
    'PLAYER_IDENTITY',
    'PROFILE',
    'MATCH_STATISTICS',
    'CAREER',
    'TRANSFER_HISTORY',
    'MARKET_VALUE',
    'CONTRACT',
    'POSITION_USAGE',
  ]
  for (const cap of expected) {
    expect(adapter.capabilities.has(cap)).toBe(true)
  }
})

test('SOFASCORE_CAPABILITIES includes profile capability', () => {
  expect(SOFASCORE_CAPABILITIES.has('PROFILE')).toBe(true)
})

test('SOFASCORE_FIELD_MAP entries have correct structure', () => {
  for (const entry of SOFASCORE_FIELD_MAP) {
    expect(entry.sofastKey).toBeTruthy()
    expect(entry.canonical).toBeTruthy()
    expect(['player', 'player.nested']).toContain(entry.extractor)
  }
})

// ── Unsupported Capability ────────────────────────────────────────────────

test('fetch with unsupported capability', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['INJURY_HISTORY']) },
    { requestId: 'test-001' },
  )
  expect(result.unsupportedCapabilities).toContain('INJURY_HISTORY')
})

test('fetch with all unsupported capabilities', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['SALARY', 'INJURY_HISTORY']) },
    { requestId: 'test-002' },
  )
  expect(result.unsupportedCapabilities).toHaveLength(2)
  expect(result.status).toBe('COMPLETED')
})

// ── Cancellation ──────────────────────────────────────────────────────────

test('fetch with cancelled signal returns FAILED', async () => {
  const controller = new AbortController()
  controller.abort()
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-cancel', signal: controller.signal },
  )
  expect(result.status).toBe('FAILED')
  expect(result.error).toContain('INGESTION_CANCELLED')
})

// ── Valid Profile — All 4 Players ────────────────────────────────────────

const PLAYER_IDS = ['824509', '566102', '233114', '904096']

for (const pid of PLAYER_IDS) {
  test(`valid profile fetch for player ${pid}`, async () => {
    const result = await adapter.fetch(
      { providerPlayerId: pid, capabilities: new Set(['PROFILE', 'PLAYER_IDENTITY']) },
      { requestId: `test-${pid}` },
    )
    expect(result.status).toBe('COMPLETED')
    expect(result.observations.length).toBeGreaterThan(0)
    expect(result.runId).toBe(`test-${pid}`)

    for (const obs of result.observations) {
      expect(obs.provider).toBe('sofascore')
      expect(obs.ingestionRunId).toBe(`test-${pid}`)
      expect(obs.status).toBe('VALID')
      expect(obs.confidence).toBe(1.0)
      expect(obs.canonicalPlayerId).toBeTruthy()
      expect(obs.providerPlayerId).toBe(pid)
      expect(obs.rawPayloadRef).toBeTruthy()
    }
  })
}

// ── Field-Level Provenance ────────────────────────────────────────────────

test('profile contains height observation', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-height' },
  )
  const heightObs = result.observations.find((o) => o.canonicalField === 'height')
  expect(heightObs).toBeTruthy()
  expect(heightObs!.canonicalField).toBe('height')
})

test('profile contains weight observation', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-weight' },
  )
  const weightObs = result.observations.find((o) => o.canonicalField === 'weight')
  expect(weightObs).toBeTruthy()
})

test('profile contains position observation', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-pos' },
  )
  const posObs = result.observations.find((o) => o.canonicalField === 'position')
  expect(posObs).toBeTruthy()
})

test('profile contains foot observation', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-foot' },
  )
  const footObs = result.observations.find((o) => o.canonicalField === 'foot')
  expect(footObs).toBeTruthy()
  expect(footObs!.value).toBe('left')
})

test('profile contains club observation', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-club' },
  )
  const clubObs = result.observations.find((o) => o.canonicalField === 'club')
  expect(clubObs).toBeTruthy()
})

// ── Normalizer Delegation ─────────────────────────────────────────────────

test('height normalization delegates to unit-normalizer', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-norm-height' },
  )
  const obs = result.observations.find((o) => o.canonicalField === 'height')!
  const val = obs.value as { value: number; unit: string }
  expect(val).toHaveProperty('value')
  expect(val).toHaveProperty('unit')
  expect(val.unit).toBe('cm')
})

test('weight normalization delegates to unit-normalizer', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-norm-weight' },
  )
  const obs = result.observations.find((o) => o.canonicalField === 'weight')!
  const val = obs.value as { value: number; unit: string }
  expect(val).toHaveProperty('value')
  expect(val).toHaveProperty('unit')
  expect(val.unit).toBe('kg')
})

test('foot normalization uses text-normalizer', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '233114', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-norm-foot' },
  )
  const obs = result.observations.find((o) => o.canonicalField === 'foot')!
  expect(typeof obs.value).toBe('string')
})

test('position normalization uses position-normalizer', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-norm-pos' },
  )
  const obs = result.observations.find((o) => o.canonicalField === 'position')!
  expect(typeof obs.value).toBe('string')
})

// ── Position Metadata ─────────────────────────────────────────────────────

test('GK position has metadata', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-pos-meta' },
  )
  const obs = result.observations.find((o) => o.canonicalField === 'position')!
  expect(obs.metadata).toBeTruthy()
  expect(obs.metadata!.positionFamily).toBeTruthy()
})

// ── Identity Mapping ──────────────────────────────────────────────────────

test('missing player identity quarantines observation', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: 'unknown-999', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-identity-missing' },
  )
  expect(result.status).toBe('FAILED')
  expect(result.quarantined).toHaveLength(1)
  expect(result.quarantined[0].reason).toBe('IDENTITY_MAPPING_REQUIRED')
})

// ── Empty Capabilities ────────────────────────────────────────────────────

test('fetch with empty capabilities set', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set() },
    { requestId: 'test-empty-caps' },
  )
  expect(result.status).toBe('COMPLETED')
})

// ── Normalization Version ─────────────────────────────────────────────────

test('observations carry normalization version', async () => {
  const result = await adapter.fetch(
    { providerPlayerId: '824509', capabilities: new Set(['PROFILE']) },
    { requestId: 'test-version' },
  )
  for (const obs of result.observations) {
    expect(obs.normalizationVersion).toBe('1.0')
  }
})

// ── No BENCHMARKS Import ─────────────────────────────────────────────────

test('no BENCHMARKS or scoring logic imported', () => {
  const adapterPath = path.join(__dirname, '../../src/lib/providers/adapters/sofascore/sofascore-adapter.ts')
  const source = fs.readFileSync(adapterPath, 'utf-8')
  expect(source).not.toContain('BENCHMARKS')
  expect(source).not.toContain('scoreToPercentile')
  expect(source).not.toContain('percentile')
  expect(source).not.toContain('stats-aggregator')
})

// ── Core Contract Isolation ───────────────────────────────────────────────

test('no Sofascore DTO leakage into core contracts', () => {
  const coreDir = path.join(__dirname, '../../src/lib/providers/core')

  // Core files should not import from adapter
  const coreFiles = fs.readdirSync(coreDir).filter((f: string) => f.endsWith('.ts'))
  for (const file of coreFiles) {
    const content = fs.readFileSync(path.join(coreDir, file), 'utf-8')
    expect(content).not.toContain('sofascore')
    expect(content).not.toContain('Sofascore')
  }
})
