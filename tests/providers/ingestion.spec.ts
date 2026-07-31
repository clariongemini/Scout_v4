import { test, expect } from '@playwright/test'
import { createFixedClock } from '../../src/lib/providers/ingestion/clock'
import { DEFAULT_RETRY_POLICY, evaluateRetry, sleep } from '../../src/lib/providers/ingestion/retry-policy'
import { DEFAULT_FRESHNESS_POLICY, checkFreshness, isFresh } from '../../src/lib/providers/ingestion/freshness-policy'
import { IngestionAuditLogger } from '../../src/lib/providers/ingestion/ingestion-audit'
import { MemoryIngestionAuditStore } from '../../src/lib/providers/storage/memory-audit-store'
import { IngestionService } from '../../src/lib/providers/ingestion/ingestion-service'
import { ProviderError } from '../../src/lib/providers/core/provider-error'
import { MemoryObservationStore } from '../../src/lib/providers/storage/memory-observation-store'
import { MemoryIngestionRunStore } from '../../src/lib/providers/storage/memory-ingestion-run-store'
import { MemoryRawPayloadStore } from '../../src/lib/providers/storage/memory-raw-payload-store'
import { createStores } from '../../src/lib/providers/storage/config'
import type { ObservationRecord } from '../../src/lib/providers/storage/types'
import type { ProviderAdapter, ProviderRequest, ProviderExecutionContext } from '../../src/lib/providers/core/provider'
import type { ProviderIngestionResult } from '../../src/lib/providers/core/ingestion-result'
import type { ProviderName, ProviderCapability, CanonicalPlayerField } from '@/types/provider'

// ═══════════════════════════════════════════════════════════════════════════
// Clock
// ═══════════════════════════════════════════════════════════════════════════

test.describe('Clock', () => {
  test('FixedClock returns fixed timestamp', () => {
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    expect(clock.nowISO()).toBe('2026-01-15T10:00:00.000Z')
    expect(clock.nowMs()).toBe(new Date('2026-01-15T10:00:00.000Z').getTime())
  })

  test('FixedClock accepts custom ms', () => {
    const clock = createFixedClock('2026-01-15T10:00:00.000Z', 1000000)
    expect(clock.nowMs()).toBe(1000000)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Retry Policy
// ═══════════════════════════════════════════════════════════════════════════

test.describe('Retry policy', () => {
  test('non-retryable error returns shouldRetry false', () => {
    const error = new ProviderError('INVALID_RESPONSE', 'bad data', false)
    const decision = evaluateRetry(error, 1, DEFAULT_RETRY_POLICY)
    expect(decision.shouldRetry).toBe(false)
    expect(decision.reason).toBe('NON_RETRYABLE_ERROR')
  })

  test('retryable error returns shouldRetry true', () => {
    const error = new ProviderError('NETWORK_ERROR', 'network down', true)
    const decision = evaluateRetry(error, 1, DEFAULT_RETRY_POLICY)
    expect(decision.shouldRetry).toBe(true)
    expect(decision.reason).toBe('RETRYABLE')
  })

  test('max attempts returns shouldRetry false', () => {
    const error = new ProviderError('NETWORK_ERROR', 'network down', true)
    const decision = evaluateRetry(error, DEFAULT_RETRY_POLICY.maxAttempts, DEFAULT_RETRY_POLICY)
    expect(decision.shouldRetry).toBe(false)
    expect(decision.reason).toBe('MAX_ATTEMPTS_EXHAUSTED')
  })

  test('aborted signal returns shouldRetry false', () => {
    const controller = new AbortController()
    controller.abort()
    const error = new ProviderError('NETWORK_ERROR', 'network down', true)
    const decision = evaluateRetry(error, 1, DEFAULT_RETRY_POLICY, { signal: controller.signal })
    expect(decision.shouldRetry).toBe(false)
    expect(decision.reason).toBe('CANCELLED')
  })

  test('exponential backoff increases delay', () => {
    const policy = { ...DEFAULT_RETRY_POLICY, jitter: false }
    const error = new ProviderError('NETWORK_ERROR', 'network down', true)

    const d1 = evaluateRetry(error, 1, policy)
    const d2 = evaluateRetry(error, 2, policy)
    const d3 = evaluateRetry(error, 3, policy)

    expect(d1.delayMs).toBe(1000)
    expect(d2.delayMs).toBe(2000)
    expect(d3.delayMs).toBe(4000)
  })

  test('retryAfterMs overrides backoff', () => {
    const policy = { ...DEFAULT_RETRY_POLICY, jitter: false }
    const error = new ProviderError('RATE_LIMITED', 'rate limited', true, 5000)
    const decision = evaluateRetry(error, 1, policy)
    expect(decision.delayMs).toBe(5000)
    expect(decision.retryAfterMs).toBe(5000)
  })

  test('maxDelayMs caps backoff', () => {
    const policy = { ...DEFAULT_RETRY_POLICY, jitter: false, baseDelayMs: 10000, maxDelayMs: 15000, maxAttempts: 10 }
    const error = new ProviderError('NETWORK_ERROR', 'network down', true)
    const decision = evaluateRetry(error, 4, policy)
    expect(decision.delayMs).toBe(15000)
  })

  test('jitter produces different delays', () => {
    const error = new ProviderError('NETWORK_ERROR', 'network down', true)
    const delays = new Set<number>()
    for (let i = 0; i < 20; i++) {
      const decision = evaluateRetry(error, 1, DEFAULT_RETRY_POLICY)
      delays.add(decision.delayMs)
    }
    expect(delays.size).toBeGreaterThan(1)
  })

  test('sleep resolves after delay', async () => {
    const start = Date.now()
    await sleep(50)
    const elapsed = Date.now() - start
    expect(elapsed).toBeGreaterThanOrEqual(40)
  })

  test('sleep rejects on abort', async () => {
    const controller = new AbortController()
    setTimeout(() => controller.abort(), 10)
    await expect(sleep(1000, controller.signal)).rejects.toThrow('Sleep cancelled')
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Freshness Policy
// ═══════════════════════════════════════════════════════════════════════════

test.describe('Freshness policy', () => {
  test('null observation is missing', () => {
    const result = checkFreshness(null, 'goals', DEFAULT_FRESHNESS_POLICY, 1000)
    expect(result.status).toBe('missing')
  })

  test('recent observation is fresh', () => {
    const nowMs = new Date('2026-01-15T10:00:00.000Z').getTime()
    const obs: ObservationRecord = {
      id: 'obs-1',
      ingestionRunId: 'run-1',
      canonicalPlayerId: 'p1',
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'goals',
      value: 15,
      valueType: 'number',
      status: 'VALID',
      confidence: 1.0,
      rawPayloadRef: 'ref-1',
      normalizationVersion: '1.0',
      fetchedAt: '2026-01-15T09:00:00.000Z',
    }
    const result = checkFreshness(obs, 'goals', DEFAULT_FRESHNESS_POLICY, nowMs)
    expect(result.status).toBe('fresh')
  })

  test('old observation is stale', () => {
    const nowMs = new Date('2026-01-16T10:00:00.000Z').getTime()
    const obs: ObservationRecord = {
      id: 'obs-1',
      ingestionRunId: 'run-1',
      canonicalPlayerId: 'p1',
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'goals',
      value: 15,
      valueType: 'number',
      status: 'VALID',
      confidence: 1.0,
      rawPayloadRef: 'ref-1',
      normalizationVersion: '1.0',
      fetchedAt: '2026-01-15T09:00:00.000Z',
    }
    const result = checkFreshness(obs, 'goals', DEFAULT_FRESHNESS_POLICY, nowMs)
    expect(result.status).toBe('stale')
  })

  test('marketValue has longer TTL than goals', () => {
    const nowMs = new Date('2026-01-25T00:00:00.000Z').getTime()
    const fetchedAt = '2026-01-15T00:00:00.000Z'

    const goalsObs: ObservationRecord = {
      id: 'obs-1', ingestionRunId: 'run-1', canonicalPlayerId: 'p1',
      provider: 'sofascore', providerPlayerId: '824509',
      canonicalField: 'goals', value: 15, valueType: 'number',
      status: 'VALID', confidence: 1.0, rawPayloadRef: 'ref-1',
      normalizationVersion: '1.0', fetchedAt,
    }

    const mvObs: ObservationRecord = {
      id: 'obs-2', ingestionRunId: 'run-1', canonicalPlayerId: 'p1',
      provider: 'sofascore', providerPlayerId: '824509',
      canonicalField: 'marketValue', value: 50000000, valueType: 'number',
      status: 'VALID', confidence: 1.0, rawPayloadRef: 'ref-2',
      normalizationVersion: '1.0', fetchedAt,
    }

    const goalsResult = checkFreshness(goalsObs, 'goals', DEFAULT_FRESHNESS_POLICY, nowMs)
    const mvResult = checkFreshness(mvObs, 'marketValue', DEFAULT_FRESHNESS_POLICY, nowMs)

    expect(goalsResult.status).toBe('stale')
    expect(mvResult.status).toBe('fresh')
  })

  test('dateOfBirth has very long TTL', () => {
    const nowMs = new Date('2026-02-01T00:00:00.000Z').getTime()
    const fetchedAt = '2025-06-01T00:00:00.000Z'

    const obs: ObservationRecord = {
      id: 'obs-1', ingestionRunId: 'run-1', canonicalPlayerId: 'p1',
      provider: 'sofascore', providerPlayerId: '824509',
      canonicalField: 'dateOfBirth', value: '1990-01-01', valueType: 'date',
      status: 'VALID', confidence: 1.0, rawPayloadRef: 'ref-1',
      normalizationVersion: '1.0', fetchedAt,
    }

    const result = checkFreshness(obs, 'dateOfBirth', DEFAULT_FRESHNESS_POLICY, nowMs)
    expect(result.status).toBe('fresh')
  })

  test('isFresh helper returns boolean', () => {
    expect(isFresh(null, 'goals', DEFAULT_FRESHNESS_POLICY, 1000)).toBe(false)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Ingestion Audit Logger
// ═══════════════════════════════════════════════════════════════════════════

test.describe('IngestionAuditLogger', () => {
  const baseEvent = {
    runId: 'run-1',
    provider: 'sofascore' as const,
    providerPlayerId: '824509',
    canonicalPlayerId: 'p1',
    correlationId: 'req-1',
    attemptDomain: 'provider' as const,
    attemptNumber: 1,
  }

  test('log appends entry through the audit store with generated id and timestamp', async () => {
    const store = new MemoryIngestionAuditStore()
    const logger = new IngestionAuditLogger(store)
    const id = await logger.log({ ...baseEvent, eventType: 'SUCCEEDED' })
    const entries = await logger.getEntriesForRun('run-1')
    expect(entries).toHaveLength(1)
    expect(entries[0].id).toBe(id)
    expect(entries[0].createdAt).toBeTruthy()
    expect(entries[0].eventType).toBe('SUCCEEDED')
  })

  test('getEntriesForPlayer filters by canonical player', async () => {
    const store = new MemoryIngestionAuditStore()
    const logger = new IngestionAuditLogger(store)
    await logger.log({ ...baseEvent, runId: 'run-1', canonicalPlayerId: 'p1', eventType: 'SUCCEEDED' })
    await logger.log({ ...baseEvent, runId: 'run-2', canonicalPlayerId: 'p2', providerPlayerId: '566102', eventType: 'SUCCEEDED' })
    expect(await logger.getEntriesForPlayer('p1')).toHaveLength(1)
    expect(await logger.getEntriesForPlayer('p2')).toHaveLength(1)
  })

  test('getEntriesForProvider filters by provider', async () => {
    const store = new MemoryIngestionAuditStore()
    const logger = new IngestionAuditLogger(store)
    await logger.log({ ...baseEvent, runId: 'run-1', eventType: 'SUCCEEDED' })
    await logger.log({ ...baseEvent, runId: 'run-2', provider: 'fbref', providerPlayerId: '123', eventType: 'SUCCEEDED' })
    expect(await logger.getEntriesForProvider('sofascore')).toHaveLength(1)
    expect(await logger.getEntriesForProvider('fbref')).toHaveLength(1)
  })

  test('clear empties entries', async () => {
    const store = new MemoryIngestionAuditStore()
    const logger = new IngestionAuditLogger(store)
    await logger.log({ ...baseEvent, eventType: 'SUCCEEDED' })
    expect(await logger.getEntriesForRun('run-1')).toHaveLength(1)
    store.clear()
    expect(await logger.getEntriesForRun('run-1')).toHaveLength(0)
  })

  test('append preserves ordering and metadata', async () => {
    const store = new MemoryIngestionAuditStore()
    const logger = new IngestionAuditLogger(store)
    await logger.log({ ...baseEvent, eventType: 'STARTED' })
    await logger.log({ ...baseEvent, eventType: 'ATTEMPT_STARTED' })
    await logger.log({ ...baseEvent, eventType: 'COMPLETED', terminalReason: 'SUCCESS', adapterCalled: true, rawPayloadStored: true, observationsWritten: 3 })
    const entries = store.all()
    expect(entries.map((e) => e.eventType)).toEqual(['STARTED', 'ATTEMPT_STARTED', 'COMPLETED'])
    expect(entries[2].terminalReason).toBe('SUCCESS')
    expect(entries[2].observationsWritten).toBe(3)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// Ingestion Service
// ═══════════════════════════════════════════════════════════════════════════

class TestAdapter implements ProviderAdapter {
  readonly name: ProviderName = 'sofascore'
  readonly capabilities: ReadonlySet<ProviderCapability> = new Set(['PROFILE', 'MATCH_STATISTICS'])
  public fetchCalls: number = 0
  public lastSignal?: AbortSignal

  constructor(
    private readonly result: ProviderIngestionResult | null = null,
    private readonly error: ProviderError | null = null,
  ) {}

  async fetch(
    _request: ProviderRequest,
    context: ProviderExecutionContext,
  ): Promise<ProviderIngestionResult> {
    this.fetchCalls++
    this.lastSignal = context.signal
    if (this.error) throw this.error
    if (this.result) return this.result
    throw new Error('No result configured')
  }
}

function createSuccessResult(): ProviderIngestionResult {
  return {
    runId: 'run-1',
    observations: [],
    quarantined: [],
    status: 'COMPLETED',
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
  }
}

function createStore() {
  return createStores({ mode: 'memory' })
}

test.describe('IngestionService', () => {
  test('successful ingestion returns COMPLETED', async () => {
    const stores = createStore()
    const adapter = new TestAdapter(createSuccessResult())
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const auditLogger = new IngestionAuditLogger(stores.audit)

    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: DEFAULT_RETRY_POLICY,
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger,
    })

    const result = await service.ingest({
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalPlayerId: 'p1',
      capabilities: new Set(['PROFILE']),
      fields: ['goals'],
    })

    expect(result.status).toBe('COMPLETED')
    expect(result.attempts).toBe(1)
    expect(adapter.fetchCalls).toBe(1)
  })

  test('non-retryable error returns FAILED immediately', async () => {
    const stores = createStore()
    const adapter = new TestAdapter(null, new ProviderError('INVALID_RESPONSE', 'bad data', false))
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const auditLogger = new IngestionAuditLogger(stores.audit)

    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: DEFAULT_RETRY_POLICY,
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger,
    })

    const result = await service.ingest({
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalPlayerId: 'p1',
      capabilities: new Set(['PROFILE']),
      fields: ['goals'],
    })

    expect(result.status).toBe('FAILED')
    expect(result.attempts).toBe(1)
    expect(adapter.fetchCalls).toBe(1)
  })

  test('retryable error retries up to max attempts', async () => {
    const stores = createStore()
    const adapter = new TestAdapter(null, new ProviderError('NETWORK_ERROR', 'network down', true))
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const auditLogger = new IngestionAuditLogger(stores.audit)

    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 10, jitter: false },
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger,
    })

    const result = await service.ingest({
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalPlayerId: 'p1',
      capabilities: new Set(['PROFILE']),
      fields: ['goals'],
    })

    expect(result.status).toBe('FAILED')
    expect(result.attempts).toBe(DEFAULT_RETRY_POLICY.maxAttempts)
    expect(adapter.fetchCalls).toBe(DEFAULT_RETRY_POLICY.maxAttempts)
  })

  test('cancellation aborts immediately', async () => {
    const stores = createStore()
    const adapter = new TestAdapter(null, new ProviderError('NETWORK_ERROR', 'network down', true))
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const auditLogger = new IngestionAuditLogger(stores.audit)

    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 10000, jitter: false },
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger,
    })

    const controller = new AbortController()
    setTimeout(() => controller.abort(), 10)

    const result = await service.ingest({
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalPlayerId: 'p1',
      capabilities: new Set(['PROFILE']),
      fields: ['goals'],
    }, controller.signal)

    expect(result.status).toBe('FAILED')
    expect(adapter.fetchCalls).toBe(1)
  })

  test('fresh data skips fetch', async () => {
    const stores = createStore()
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const auditLogger = new IngestionAuditLogger(stores.audit)

    await stores.observation.save({
      id: '',
      ingestionRunId: 'prev-run',
      canonicalPlayerId: 'p1',
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'goals',
      value: 15,
      valueType: 'number',
      status: 'VALID',
      confidence: 1.0,
      rawPayloadRef: 'ref-1',
      normalizationVersion: '1.0',
      fetchedAt: '2026-01-15T09:00:00.000Z',
    })

    const adapter = new TestAdapter(createSuccessResult())
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: DEFAULT_RETRY_POLICY,
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger,
    })

    const result = await service.ingest({
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalPlayerId: 'p1',
      capabilities: new Set(['PROFILE']),
      fields: ['goals'],
    })

    expect(result.status).toBe('COMPLETED')
    expect(adapter.fetchCalls).toBe(0)
    expect(result.attempts).toBe(1)
  })

  test('stale data triggers fetch', async () => {
    const stores = createStore()
    const clock = createFixedClock('2026-01-20T10:00:00.000Z')
    const auditLogger = new IngestionAuditLogger(stores.audit)

    await stores.observation.save({
      id: '',
      ingestionRunId: 'prev-run',
      canonicalPlayerId: 'p1',
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'goals',
      value: 15,
      valueType: 'number',
      status: 'VALID',
      confidence: 1.0,
      rawPayloadRef: 'ref-1',
      normalizationVersion: '1.0',
      fetchedAt: '2026-01-15T09:00:00.000Z',
    })

    const adapter = new TestAdapter(createSuccessResult())
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: DEFAULT_RETRY_POLICY,
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger,
    })

    const result = await service.ingest({
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalPlayerId: 'p1',
      capabilities: new Set(['PROFILE']),
      fields: ['goals'],
    })

    expect(result.status).toBe('COMPLETED')
    expect(adapter.fetchCalls).toBe(1)
  })

  test('audit log records all attempts', async () => {
    const stores = createStore()
    const adapter = new TestAdapter(null, new ProviderError('NETWORK_ERROR', 'network down', true))
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const auditLogger = new IngestionAuditLogger(stores.audit)

    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 10, jitter: false },
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger,
    })

    const result = await service.ingest({
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalPlayerId: 'p1',
      capabilities: new Set(['PROFILE']),
      fields: ['goals'],
    })

    const entries = await auditLogger.getEntriesForRun(result.runId)
    expect(entries.some((e) => e.eventType === 'RETRY')).toBe(true)
    expect(entries.some((e) => e.eventType === 'FAILED')).toBe(true)
  })

  test('previous valid data preserved on failure', async () => {
    const stores = createStore()
    const clock = createFixedClock('2026-01-20T10:00:00.000Z')
    const auditLogger = new IngestionAuditLogger(stores.audit)

    await stores.observation.save({
      id: 'obs-1',
      ingestionRunId: 'prev-run',
      canonicalPlayerId: 'p1',
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'goals',
      value: 15,
      valueType: 'number',
      status: 'VALID',
      confidence: 1.0,
      rawPayloadRef: 'ref-1',
      normalizationVersion: '1.0',
      fetchedAt: '2026-01-15T09:00:00.000Z',
    })

    const adapter = new TestAdapter(null, new ProviderError('NETWORK_ERROR', 'network down', true))
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 10, jitter: false },
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger,
    })

    await service.ingest({
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalPlayerId: 'p1',
      capabilities: new Set(['PROFILE']),
      fields: ['goals'],
    })

    const obs = await stores.observation.getLatestByField('p1', 'goals', 'sofascore')
    expect(obs).not.toBeNull()
    expect(obs!.value).toBe(15)
  })

  test('retryable error code triggers retry', () => {
    const error = new ProviderError('RATE_LIMITED', 'rate limited', true, 5000)
    const decision = evaluateRetry(error, 1, { ...DEFAULT_RETRY_POLICY, jitter: false })
    expect(decision.shouldRetry).toBe(true)
    expect(decision.delayMs).toBe(5000)
  })

  test('non-retryable error code does not retry even if retryable=true', () => {
    const error = new ProviderError('INVALID_RESPONSE', 'bad data', true)
    const decision = evaluateRetry(error, 1, DEFAULT_RETRY_POLICY)
    expect(decision.shouldRetry).toBe(false)
    expect(decision.reason).toBe('ERROR_CODE_NOT_RETRYABLE')
  })
})
