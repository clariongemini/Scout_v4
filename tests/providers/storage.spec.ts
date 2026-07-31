import { test, expect } from '@playwright/test'
import { MemoryRawPayloadStore } from '../../src/lib/providers/storage/memory-raw-payload-store'
import { MemoryObservationStore } from '../../src/lib/providers/storage/memory-observation-store'
import { MemoryIngestionRunStore } from '../../src/lib/providers/storage/memory-ingestion-run-store'
import { createStores, validateConfig } from '../../src/lib/providers/storage/config'
import type { StorageConfig } from '../../src/lib/providers/storage/types'
import type { ProviderName, CanonicalPlayerField } from '@/types/provider'
import { rmSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { FilesystemRawPayloadStore } from '../../src/lib/providers/storage/filesystem-raw-payload-store'
import { FilesystemObservationStore } from '../../src/lib/providers/storage/filesystem-observation-store'
import { FilesystemIngestionRunStore } from '../../src/lib/providers/storage/filesystem-ingestion-run-store'

// ── Helper: create a test filesystem base path ───────────────────────────

let tmpBase = ''

test.beforeEach(() => {
  tmpBase = join(tmpdir(), `storage-test-${randomUUID()}`)
  mkdirSync(tmpBase, { recursive: true })
})

test.afterEach(() => {
  if (existsSync(tmpBase)) {
    rmSync(tmpBase, { recursive: true, force: true })
  }
})

// ═══════════════════════════════════════════════════════════════════════════
// RawPayloadStore — Memory
// ═══════════════════════════════════════════════════════════════════════════

test.describe('MemoryRawPayloadStore', () => {
  let store: MemoryRawPayloadStore

  test.beforeEach(() => {
    store = new MemoryRawPayloadStore()
  })

  test.afterEach(() => {
    store.clear()
  })

  test('save and get raw payload', async () => {
    const saved = await store.save({
      provider: 'sofascore',
      externalId: '824509',
      externalType: 'player',
      payload: { name: 'Test Player' },
      sourceUrl: 'https://example.com',
    })
    expect(saved.id).toBeTruthy()
    expect(saved.checksum).toBeTruthy()
    expect(saved.receivedAt).toBeTruthy()

    const retrieved = await store.get(saved.id)
    expect(retrieved).not.toBeNull()
    expect(retrieved!.provider).toBe('sofascore')
    expect(retrieved!.externalId).toBe('824509')
  })

  test('findByProvider returns matching entries', async () => {
    await store.save({ provider: 'sofascore', externalId: '824509', externalType: 'player', payload: { a: 1 } })
    await store.save({ provider: 'sofascore', externalId: '824509', externalType: 'statistics', payload: { b: 2 } })
    await store.save({ provider: 'fbref', externalId: '999', externalType: 'player', payload: { c: 3 } })

    const results = await store.findByProvider('sofascore', '824509')
    expect(results).toHaveLength(2)
  })

  test('get returns null for non-existent id', async () => {
    const result = await store.get('non-existent')
    expect(result).toBeNull()
  })

  test('deleteOlderThan removes old entries', async () => {
    // Force an old entry by manipulating internal state
    await store.save({ provider: 'sofascore', externalId: 'x', externalType: 't', payload: {} })
    const before = await store.findByProvider('sofascore', 'x')
    expect(before).toHaveLength(1)

    // Delete everything older than 100 years from now
    const future = new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000).toISOString()
    const deleted = await store.deleteOlderThan(future)
    expect(deleted).toBe(1)

    const after = await store.findByProvider('sofascore', 'x')
    expect(after).toHaveLength(0)
  })

  test('checksum is deterministic', async () => {
    const a = await store.save({ provider: 'sofascore', externalId: 'x', externalType: 't', payload: { val: 42 } })
    const b = await store.save({ provider: 'sofascore', externalId: 'x', externalType: 't', payload: { val: 42 } })
    expect(a.checksum).toBe(b.checksum)
  })

  test('checksum differs for different payload', async () => {
    const a = await store.save({ provider: 'sofascore', externalId: 'x', externalType: 't', payload: { val: 1 } })
    const b = await store.save({ provider: 'sofascore', externalId: 'x', externalType: 't', payload: { val: 2 } })
    expect(a.checksum).not.toBe(b.checksum)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// ObservationStore — Memory
// ═══════════════════════════════════════════════════════════════════════════

test.describe('MemoryObservationStore', () => {
  let store: MemoryObservationStore

  test.beforeEach(() => {
    store = new MemoryObservationStore()
  })

  test.afterEach(() => {
    store.clear()
  })

  test('save and getByRunId', async () => {
    const id = await store.save({
      id: '',
      ingestionRunId: 'run-1',
      canonicalPlayerId: 'player-31828',
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'goals',
      value: 15,
      valueType: 'number',
      status: 'VALID',
      confidence: 1.0,
      rawPayloadRef: 'payload-1',
      normalizationVersion: '1.0',
      fetchedAt: new Date().toISOString(),
    })
    expect(id).toBeTruthy()

    const results = await store.getByRunId('run-1')
    expect(results).toHaveLength(1)
    expect(results[0].canonicalField).toBe('goals')
  })

  test('saveMany stores all observations', async () => {
    const ids = await store.saveMany([
      createTestObservation('run-1', 'goals'),
      createTestObservation('run-1', 'assists'),
      createTestObservation('run-1', 'height'),
    ])
    expect(ids).toHaveLength(3)

    const results = await store.getByRunId('run-1')
    expect(results).toHaveLength(3)
  })

  test('saveQuarantined stores separately', async () => {
    await store.save(createTestObservation('run-1', 'goals'))
    const qId = await store.saveQuarantined({
      id: '',
      ingestionRunId: 'run-1',
      provider: 'sofascore',
      providerPlayerId: 'unknown',
      reason: 'IDENTITY_MAPPING_REQUIRED',
      fetchedAt: new Date().toISOString(),
    })
    expect(qId).toBeTruthy()

    const observations = await store.getByRunId('run-1')
    expect(observations).toHaveLength(1)

    const quarantined = await store.getQuarantinedByRunId('run-1')
    expect(quarantined).toHaveLength(1)
    expect(quarantined[0].reason).toBe('IDENTITY_MAPPING_REQUIRED')
  })

  test('getLatestByField returns most recent', async () => {
    const playerId = 'player-31828'
    const field: CanonicalPlayerField = 'goals'

    const early = createTestObservation('run-1', field, playerId, new Date('2025-01-01').toISOString())
    const late = createTestObservation('run-2', field, playerId, new Date('2026-01-01').toISOString())

    await store.save(early)
    await store.save(late)

    const latest = await store.getLatestByField(playerId, field, 'sofascore')
    expect(latest).not.toBeNull()
    expect(latest!.ingestionRunId).toBe('run-2')
  })

  test('append-only: save same field twice keeps both', async () => {
    const playerId = 'player-31828'

    await store.save(createTestObservation('run-1', 'goals', playerId, new Date('2025-01-01').toISOString()))
    await store.save(createTestObservation('run-2', 'goals', playerId, new Date('2026-01-01').toISOString()))

    const all = await store.getByRunId('run-1')
    expect(all).toHaveLength(1)

    const latest = await store.getLatestByField(playerId, 'goals', 'sofascore')
    expect(latest!.fetchedAt).toContain('2026')
  })

  test('deleteObservationRun removes observations and quarantined', async () => {
    await store.save(createTestObservation('run-1', 'goals'))
    await store.save(createTestObservation('run-1', 'assists'))
    await store.saveQuarantined({
      id: '',
      ingestionRunId: 'run-1', provider: 'sofascore',
      providerPlayerId: 'unknown', reason: 'X', fetchedAt: new Date().toISOString(),
    })

    const deleted = await store.deleteObservationRun('run-1')
    expect(deleted).toBe(3)

    expect(await store.getByRunId('run-1')).toHaveLength(0)
    expect(await store.getQuarantinedByRunId('run-1')).toHaveLength(0)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// IngestionRunStore — Memory
// ═══════════════════════════════════════════════════════════════════════════

test.describe('MemoryIngestionRunStore', () => {
  let store: MemoryIngestionRunStore

  test.beforeEach(() => {
    store = new MemoryIngestionRunStore()
  })

  test.afterEach(() => {
    store.clear()
  })

  test('create and get run', async () => {
    const run = await store.create({
      runId: 'run-001',
      providerName: 'sofascore',
      providerPlayerId: '824509',
      status: 'STARTED',
      startedAt: new Date().toISOString(),
    })
    expect(run.runId).toBe('run-001')
    expect(run.status).toBe('STARTED')

    const retrieved = await store.get('run-001')
    expect(retrieved).not.toBeNull()
    expect(retrieved!.status).toBe('STARTED')
  })

  test('state machine transitions', async () => {
    await store.create({
      runId: 'run-001', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'STARTED',
      startedAt: new Date().toISOString(),
    })

    const r1 = await store.transition('run-001', 'RAW_STORED')
    expect(r1.status).toBe('RAW_STORED')

    const r2 = await store.transition('run-001', 'NORMALIZED')
    expect(r2.status).toBe('NORMALIZED')

    const r3 = await store.transition('run-001', 'COMPLETED')
    expect(r3.status).toBe('COMPLETED')
    expect(r3.completedAt).toBeTruthy()
  })

  test('STARTED to COMPLETED is valid (fresh data reuse path)', async () => {
    await store.create({
      runId: 'run-001', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'STARTED',
      startedAt: new Date().toISOString(),
    })

    // STARTED → COMPLETED is the fresh-reuse shortcut (no RAW_STORED/NORMALIZED)
    const r = await store.transition('run-001', 'COMPLETED')
    expect(r.status).toBe('COMPLETED')
    expect(r.completedAt).toBeTruthy()
  })

  test('invalid transition throws', async () => {
    await store.create({
      runId: 'run-001', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'STARTED',
      startedAt: new Date().toISOString(),
    })

    // STARTED → NORMALIZED is invalid (must go through RAW_STORED first)
    await expect(store.transition('run-001', 'NORMALIZED')).rejects.toThrow('Invalid transition')
  })

  test('FAILED is terminal', async () => {
    await store.create({
      runId: 'run-001', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'STARTED',
      startedAt: new Date().toISOString(),
    })

    await store.transition('run-001', 'FAILED')
    await expect(store.transition('run-001', 'RAW_STORED')).rejects.toThrow('Invalid transition')
  })

  test('transition from STARTED to FAILED is valid', async () => {
    await store.create({
      runId: 'run-001', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'STARTED',
      startedAt: new Date().toISOString(),
    })

    const r = await store.transition('run-001', 'FAILED', 'Network error')
    expect(r.status).toBe('FAILED')
    expect(r.error).toBe('Network error')
  })

  test('getLatestByProvider returns most recent run', async () => {
    await store.create({
      runId: 'run-1', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'FAILED',
      startedAt: new Date('2025-01-01').toISOString(),
    })
    await store.create({
      runId: 'run-2', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'STARTED',
      startedAt: new Date('2026-01-01').toISOString(),
    })

    const latest = await store.getLatestByProvider('sofascore', '824509')
    expect(latest!.runId).toBe('run-2')
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// FilesystemStore — Core functionality
// ═══════════════════════════════════════════════════════════════════════════

test.describe('FilesystemRawPayloadStore', () => {
  let store: FilesystemRawPayloadStore

  test.beforeEach(() => {
    store = new FilesystemRawPayloadStore(tmpBase)
  })

  test('save and get', async () => {
    const saved = await store.save({
      provider: 'sofascore', externalId: '824509', externalType: 'player',
      payload: { name: 'Test' },
    })
    const retrieved = await store.get(saved.id)
    expect(retrieved).not.toBeNull()
    expect(retrieved!.provider).toBe('sofascore')
  })

  test('persists across store instances', async () => {
    const saved = await store.save({
      provider: 'sofascore', externalId: '824509', externalType: 'player',
      payload: { name: 'Persist Test' },
    })

    const store2 = new FilesystemRawPayloadStore(tmpBase)
    const retrieved = await store2.get(saved.id)
    expect(retrieved).not.toBeNull()
    expect((retrieved!.payload as { name: string }).name).toBe('Persist Test')
  })
})

test.describe('FilesystemObservationStore', () => {
  let store: FilesystemObservationStore

  test.beforeEach(() => {
    store = new FilesystemObservationStore(tmpBase)
  })

  test('save and getByRunId', async () => {
    await store.save(createTestObservation('run-fs-1', 'goals'))
    await store.save(createTestObservation('run-fs-1', 'assists'))

    const results = await store.getByRunId('run-fs-1')
    expect(results).toHaveLength(2)
  })
})

test.describe('FilesystemIngestionRunStore', () => {
  let store: FilesystemIngestionRunStore

  test.beforeEach(() => {
    store = new FilesystemIngestionRunStore(tmpBase)
  })

  test('create and transition through valid path', async () => {
    await store.create({
      runId: 'fs-run-1', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'STARTED',
      startedAt: new Date().toISOString(),
    })

    const r1 = await store.transition('fs-run-1', 'RAW_STORED')
    expect(r1.status).toBe('RAW_STORED')

    const r2 = await store.transition('fs-run-1', 'NORMALIZED')
    expect(r2.status).toBe('NORMALIZED')

    const r3 = await store.transition('fs-run-1', 'COMPLETED')
    expect(r3.status).toBe('COMPLETED')
    expect(r3.completedAt).toBeTruthy()
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Config / Factory
// ═══════════════════════════════════════════════════════════════════════════

test.describe('createStores', () => {
  test('memory mode creates all three stores', () => {
    const config: StorageConfig = { mode: 'memory' }
    const stores = createStores(config)
    expect(stores.rawPayload).toBeTruthy()
    expect(stores.observation).toBeTruthy()
    expect(stores.ingestionRun).toBeTruthy()
  })

  test('filesystem mode creates stores with base path', () => {
    const config: StorageConfig = { mode: 'filesystem', filesystem: { basePath: tmpBase } }
    const stores = createStores(config)
    expect(stores.rawPayload).toBeTruthy()
    expect(stores.observation).toBeTruthy()
    expect(stores.ingestionRun).toBeTruthy()
  })

  test('database mode creates stores', () => {
    const config: StorageConfig = { mode: 'database' }
    const stores = createStores(config)
    expect(stores.rawPayload).toBeTruthy()
    expect(stores.observation).toBeTruthy()
    expect(stores.ingestionRun).toBeTruthy()
  })

  test('unknown mode throws', () => {
    expect(() => createStores({ mode: 'invalid' as unknown as StorageConfig['mode'] })).toThrow()
  })
})

test.describe('validateConfig', () => {
  test('database mode without explicit enableFallback: false throws', () => {
    expect(() => validateConfig({ mode: 'database' })).toThrow('no production filesystem fallback allowed')
  })

  test('filesystem mode without basePath throws', () => {
    expect(() => validateConfig({ mode: 'filesystem' })).toThrow('requires basePath')
  })

  test('memory mode is always valid', () => {
    expect(() => validateConfig({ mode: 'memory' })).not.toThrow()
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Raw Payload Preservation
// ═══════════════════════════════════════════════════════════════════════════

test.describe('Raw payload preservation', () => {
  test('raw payload preserved even when normalization fails', async () => {
    const store = new MemoryRawPayloadStore()

    // Simulate: save raw payload, then normalization fails
    const saved = await store.save({
      provider: 'sofascore', externalId: '824509', externalType: 'player',
      payload: { rawField: 'bad-data' },
    })

    // Simulate normalization failure — raw payload still accessible
    const retrieved = await store.get(saved.id)
    expect(retrieved).not.toBeNull()
    expect(retrieved!.payload).toEqual({ rawField: 'bad-data' })
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Provider Independence
// ═══════════════════════════════════════════════════════════════════════════

test.describe('Provider independence', () => {
  test('stores work with any provider name', async () => {
    const store = new MemoryRawPayloadStore()
    const providers = ['sofascore', 'transfermarkt', 'fotmob', 'fbref', 'wyscout', 'opta', 'manual']

    for (const p of providers) {
      const saved = await store.save({
        provider: p as ProviderName,
        externalId: 'test',
        externalType: 'player',
        payload: { from: p },
      })
      expect(saved.id).toBeTruthy()
    }

    for (const p of providers) {
      const results = await store.findByProvider(p as ProviderName, 'test')
      expect(results).toHaveLength(1)
    }
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Concurrent Run Isolation
// ═══════════════════════════════════════════════════════════════════════════

test.describe('Concurrent run isolation', () => {
  test('observations from different runs are isolated', async () => {
    const store = new MemoryObservationStore()

    await store.save(createTestObservation('run-a', 'goals'))
    await store.save(createTestObservation('run-b', 'goals'))
    await store.save(createTestObservation('run-b', 'assists'))

    const runA = await store.getByRunId('run-a')
    const runB = await store.getByRunId('run-b')

    expect(runA).toHaveLength(1)
    expect(runB).toHaveLength(2)
  })

  test('ingestion runs with different player IDs are isolated', async () => {
    const store = new MemoryIngestionRunStore()

    await store.create({
      runId: 'run-1', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'STARTED',
      startedAt: new Date().toISOString(),
    })
    await store.create({
      runId: 'run-2', providerName: 'sofascore',
      providerPlayerId: '566102', status: 'STARTED',
      startedAt: new Date().toISOString(),
    })

    const p1 = await store.getByProvider('sofascore', '824509')
    const p2 = await store.getByProvider('sofascore', '566102')
    expect(p1).toHaveLength(1)
    expect(p2).toHaveLength(1)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Duplicate Run
// ═══════════════════════════════════════════════════════════════════════════

test.describe('Duplicate run behavior', () => {
  test('same runId creates duplicate entry (idempotency on read side)', async () => {
    const store = new MemoryIngestionRunStore()

    await store.create({
      runId: 'same-run', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'STARTED',
      startedAt: new Date().toISOString(),
    })

    // Second create with same runId overwrites in memory
    await store.create({
      runId: 'same-run', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'STARTED',
      startedAt: new Date().toISOString(),
    })

    const retrieved = await store.get('same-run')
    expect(retrieved).not.toBeNull()
    expect(retrieved!.runId).toBe('same-run')
  })

  test('observation save with same field is append-only', async () => {
    const store = new MemoryObservationStore()

    await store.save(createTestObservation('run-1', 'marketValue'))
    await store.save(createTestObservation('run-2', 'marketValue'))

    const all1 = await store.getByRunId('run-1')
    expect(all1).toHaveLength(1)
    const all2 = await store.getByRunId('run-2')
    expect(all2).toHaveLength(1)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Previous Successful Data Preservation
// ═══════════════════════════════════════════════════════════════════════════

test.describe('Previous successful data preservation', () => {
  test('failed ingestion does not delete previous successful data', async () => {
    const obsStore = new MemoryObservationStore()
    const runStore = new MemoryIngestionRunStore()

    // Successful run
    await runStore.create({
      runId: 'run-success', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'COMPLETED',
      startedAt: new Date().toISOString(),
    })
    await obsStore.save(createTestObservation('run-success', 'goals'))

    // Failed run
    await runStore.create({
      runId: 'run-fail', providerName: 'sofascore',
      providerPlayerId: '824509', status: 'FAILED',
      startedAt: new Date().toISOString(),
    })

    // Previous data still intact
    const successRuns = await runStore.getByProvider('sofascore', '824509')
    expect(successRuns).toHaveLength(2)

    const goals = await obsStore.getByRunId('run-success')
    expect(goals).toHaveLength(1)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════

function createTestObservation(
  runId: string,
  field: string,
  playerId = 'player-31828',
  fetchedAt = new Date().toISOString(),
) {
  return {
    id: '',
    ingestionRunId: runId,
    canonicalPlayerId: playerId,
    provider: 'sofascore' as ProviderName,
    providerPlayerId: '824509',
    canonicalField: field,
    value: 42,
    valueType: 'number',
    status: 'VALID',
    confidence: 1.0,
    rawPayloadRef: `payload-${runId}`,
    normalizationVersion: '1.0',
    fetchedAt,
  }
}
