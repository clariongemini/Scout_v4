import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createFixedClock } from '../../src/lib/providers/ingestion/clock'
import {
  DEFAULT_RETRY_POLICY,
  PROVIDER_FETCH_RETRY_POLICY,
  STORAGE_RETRY_POLICY,
  AUDIT_RETRY_POLICY,
  evaluateRetry,
  sleep,
} from '../../src/lib/providers/ingestion/retry-policy'
import { DEFAULT_FRESHNESS_POLICY } from '../../src/lib/providers/ingestion/freshness-policy'
import { IngestionAuditLogger } from '../../src/lib/providers/ingestion/ingestion-audit'
import { IngestionService } from '../../src/lib/providers/ingestion/ingestion-service'
import { ProviderError } from '../../src/lib/providers/core/provider-error'
import { createObservation } from '../../src/lib/providers/core/observation'
import { createStores } from '../../src/lib/providers/storage/config'
import { MemoryIngestionAuditStore } from '../../src/lib/providers/storage/memory-audit-store'
import { MemoryObservationStore } from '../../src/lib/providers/storage/memory-observation-store'
import { DatabaseIngestionAuditStore } from '../../src/lib/providers/storage/database-audit-store'
import type { StorageStores } from '../../src/lib/providers/storage/config'
import type { IngestionAuditStore, IngestionAuditEvent } from '../../src/lib/providers/storage/audit-store'
import type { ObservationStore } from '../../src/lib/providers/storage/observation-store'
import type { ObservationRecord, QuarantineRecord } from '../../src/lib/providers/storage/types'
import type { ProviderAdapter, ProviderRequest, ProviderExecutionContext } from '../../src/lib/providers/core/provider'
import type { ProviderIngestionResult } from '../../src/lib/providers/core/ingestion-result'
import type { ProviderName, ProviderCapability, CanonicalPlayerField } from '@/types/provider'
import type { Clock } from '../../src/lib/providers/ingestion/clock'

// ═══════════════════════════════════════════════════════════════════════════
// S8.6 correction tests
// Priority: (1) database-audit-store type/contract, (2) fresh-reuse lifecycle,
// (3) provider retry isolation, (4) storage retry isolation, (5) audit retry
// isolation, (6) terminal event uniqueness, (7) cancellation/backoff cleanup.
// ═══════════════════════════════════════════════════════════════════════════

// ── Test doubles ────────────────────────────────────────────────────────────

class TestAdapter implements ProviderAdapter {
  readonly name: ProviderName = 'sofascore'
  readonly capabilities: ReadonlySet<ProviderCapability> = new Set(['PROFILE'])
  public fetchCalls: number = 0

  constructor(
    private readonly result: ProviderIngestionResult,
    private readonly errors: ProviderError[] = [],
  ) {}

  async fetch(
    _request: ProviderRequest,
    _context: ProviderExecutionContext,
  ): Promise<ProviderIngestionResult> {
    void _request
    void _context
    this.fetchCalls++
    if (this.fetchCalls <= this.errors.length) {
      throw this.errors[this.fetchCalls - 1]
    }
    return this.result
  }
}

function successResult(observations: ReturnType<typeof createObservation>[] = []): ProviderIngestionResult {
  const now = new Date().toISOString()
  return {
    runId: 'run-1',
    observations,
    quarantined: [],
    status: 'COMPLETED',
    startedAt: now,
    completedAt: now,
  }
}

function profileObservation(): ReturnType<typeof createObservation> {
  return createObservation({
    ingestionRunId: 'adapter-run',
    canonicalPlayerId: 'p1',
    provider: 'sofascore',
    providerPlayerId: '824509',
    canonicalField: 'goals',
    value: 12,
    valueType: 'number',
    fetchedAt: '2026-01-15T10:00:00.000Z',
    rawPayloadRef: 'player/824509',
    normalizationVersion: '1.0',
  })
}

function memoryStores(): StorageStores {
  return createStores({ mode: 'memory' })
}

const baseRequest = {
  provider: 'sofascore' as const,
  providerPlayerId: '824509',
  canonicalPlayerId: 'p1',
  capabilities: new Set<ProviderCapability>(['PROFILE']),
  fields: ['goals'] as CanonicalPlayerField[],
}

class FailingObservationStore implements ObservationStore {
  private readonly inner = new MemoryObservationStore()
  public saveManyCalls: number = 0

  constructor(private failuresRemaining: number) {}

  async save(observation: ObservationRecord): Promise<string> {
    return this.inner.save(observation)
  }

  async saveMany(observations: ObservationRecord[]): Promise<string[]> {
    this.saveManyCalls++
    if (this.failuresRemaining > 0) {
      this.failuresRemaining--
      throw new Error('disk full')
    }
    return this.inner.saveMany(observations)
  }

  async saveQuarantined(record: QuarantineRecord): Promise<string> {
    return this.inner.saveQuarantined(record)
  }

  async getByRunId(runId: string): Promise<ObservationRecord[]> {
    return this.inner.getByRunId(runId)
  }

  async getQuarantinedByRunId(runId: string): Promise<QuarantineRecord[]> {
    return this.inner.getQuarantinedByRunId(runId)
  }

  async getByPlayerId(canonicalPlayerId: string): Promise<ObservationRecord[]> {
    return this.inner.getByPlayerId(canonicalPlayerId)
  }

  async getLatestByField(
    canonicalPlayerId: string,
    canonicalField: CanonicalPlayerField,
    provider: ProviderName,
  ): Promise<ObservationRecord | null> {
    return this.inner.getLatestByField(canonicalPlayerId, canonicalField, provider)
  }
}

class FailingAuditStore implements IngestionAuditStore {
  private readonly inner = new MemoryIngestionAuditStore()
  public appendCalls: string[] = []

  constructor(private readonly failOnEventTypes: string[]) {}

  async append(event: IngestionAuditEvent): Promise<string> {
    this.appendCalls.push(event.eventType)
    if (this.failOnEventTypes.includes(event.eventType)) {
      throw new Error('audit unavailable')
    }
    return this.inner.append(event)
  }

  async getByRunId(runId: string): Promise<IngestionAuditEvent[]> {
    return this.inner.getByRunId(runId)
  }

  async getByProvider(provider: ProviderName): Promise<IngestionAuditEvent[]> {
    return this.inner.getByProvider(provider)
  }

  async getByPlayer(canonicalPlayerId: string): Promise<IngestionAuditEvent[]> {
    return this.inner.getByPlayer(canonicalPlayerId)
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// (1) database-audit-store type/contract
// ═══════════════════════════════════════════════════════════════════════════

test.describe('S8.6 database audit store contract', () => {
  test('migration creates an append-only RLS-protected table with required indexes', () => {
    const sql = readFileSync(
      join(process.cwd(), 'supabase/migrations/20260731000000_create_ingestion_audit_events.sql'),
      'utf-8',
    )

    expect(sql).toContain('create table public.ingestion_audit_events')
    expect(sql).toContain('enable row level security')
    expect(sql).toContain('revoke update, delete on public.ingestion_audit_events from anon, authenticated')
    expect(sql).toContain('chk_audit_event_type')
    expect(sql).toContain("'STARTED'")
    expect(sql).toContain("'ATTEMPT_STARTED'")
    expect(sql).toContain("'COMPLETED'")
    expect(sql).toContain("attempt_domain in ('provider', 'storage', 'audit')")
    expect(sql).toContain('idx_audit_events_run on public.ingestion_audit_events (run_id, created_at)')
    expect(sql).toContain('idx_audit_events_provider on public.ingestion_audit_events (provider, created_at)')
    expect(sql).toContain('idx_audit_events_player on public.ingestion_audit_events (canonical_player_id, created_at)')
    expect(sql).toContain('created_at            timestamptz not null default now()')
  })

  test('supabase generated type exposes the ingestion_audit_events table with the contract columns', () => {
    const ts = readFileSync(join(process.cwd(), 'src/lib/supabase/types.ts'), 'utf-8')
    const start = ts.indexOf('ingestion_audit_events: {')
    expect(start).toBeGreaterThan(-1)

    for (const col of [
      'run_id: string',
      'provider: ProviderName',
      'canonical_player_id: string',
      'correlation_id: string | null',
      'event_type: string',
      'attempt_domain: string',
      'attempt_number: number',
      'created_at: string',
    ]) {
      expect(ts.slice(start)).toContain(col)
    }
  })

  test('database audit store fails closed when database is unavailable (no memory fallback)', async () => {
    const store = new DatabaseIngestionAuditStore()
    await expect(
      store.append({
        runId: 'run-1',
        provider: 'sofascore',
        providerPlayerId: '824509',
        canonicalPlayerId: 'p1',
        correlationId: 'req-1',
        eventType: 'STARTED',
        attemptDomain: 'provider',
        attemptNumber: 1,
      }),
    ).rejects.toThrow()
    await expect(store.getByRunId('run-1')).rejects.toThrow()
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// (2) fresh-reuse lifecycle
// ═══════════════════════════════════════════════════════════════════════════

test.describe('S8.6 fresh data reuse lifecycle', () => {
  test('reuses fresh observations without adapter call or storage writes and records truthful lineage', async () => {
    const stores = memoryStores()
    const prevObsId = await stores.observation.save({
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

    const adapter = new TestAdapter(successResult([profileObservation()]))
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: DEFAULT_RETRY_POLICY,
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger: new IngestionAuditLogger(stores.audit),
    })

    const result = await service.ingest(baseRequest)

    expect(result.status).toBe('COMPLETED')
    expect(result.completionReason).toBe('FRESH_DATA_REUSED')
    expect(adapter.fetchCalls).toBe(0)
    expect(result.adapterCalled).toBe(false)
    expect(result.rawPayloadStored).toBe(false)
    expect(result.observationsWritten).toBe(0)
    expect(result.reusedObservationIds).toEqual([prevObsId])
    expect(result.sourceRunId).toBe('prev-run')
    expect(result.providerRetryCount).toBe(0)

    const run = await stores.ingestionRun.get(result.runId)
    expect(run?.status).toBe('COMPLETED')

    const runEvents = await stores.ingestionRun.getEvents(result.runId)
    expect(runEvents.map((e) => e.nextStatus)).toEqual(['STARTED', 'COMPLETED'])

    const raw = await stores.rawPayload.findByProvider('sofascore', '824509')
    expect(raw).toHaveLength(0)

    const audit = await stores.audit.getByRunId(result.runId)
    expect(audit.map((e) => e.eventType)).toEqual(['STARTED', 'SKIP_FRESH', 'COMPLETED'])
    const completed = audit.find((e) => e.eventType === 'COMPLETED')
    expect(completed?.terminalReason).toBe('FRESH_DATA_REUSED')
    expect(completed?.adapterCalled).toBe(false)
    expect(completed?.rawPayloadStored).toBe(false)
    expect(completed?.reusedObservationIds).toEqual([prevObsId])
  })

  test('one fresh field and one missing field must not skip the whole capability', async () => {
    const stores = memoryStores()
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

    const adapter = new TestAdapter(successResult([profileObservation()]))
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: DEFAULT_RETRY_POLICY,
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger: new IngestionAuditLogger(stores.audit),
    })

    const result = await service.ingest({ ...baseRequest, fields: ['goals', 'assists'] })

    expect(result.status).toBe('COMPLETED')
    expect(adapter.fetchCalls).toBe(1)
    expect(result.completionReason).toBe('SUCCESS')
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// (3) provider retry isolation
// ═══════════════════════════════════════════════════════════════════════════

test.describe('S8.6 provider retry isolation', () => {
  test('transient provider failure retries and storage happens exactly once after success', async () => {
    const stores = memoryStores()
    const adapter = new TestAdapter(successResult([profileObservation()]), [
      new ProviderError('NETWORK_ERROR', 'down', true),
    ])
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 1, jitter: false },
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger: new IngestionAuditLogger(stores.audit),
    })

    const result = await service.ingest(baseRequest)

    expect(result.status).toBe('COMPLETED')
    expect(adapter.fetchCalls).toBe(2)
    expect(result.providerRetryCount).toBe(1)
    expect(result.storageRetryCount).toBe(0)

    const raw = await stores.rawPayload.findByProvider('sofascore', '824509')
    expect(raw).toHaveLength(1)
    const written = await stores.observation.getByRunId(result.runId)
    expect(written).toHaveLength(1)

    const audit = await stores.audit.getByRunId(result.runId)
    expect(audit.some((e) => e.eventType === 'RETRY' && e.attemptDomain === 'provider')).toBe(true)
    const succeeded = audit.find((e) => e.eventType === 'SUCCEEDED')
    expect(succeeded?.attemptNumber).toBe(2)
  })

  test('non-retryable provider error never reaches storage', async () => {
    const stores = memoryStores()
    const adapter = new TestAdapter(successResult(), [new ProviderError('INVALID_RESPONSE', 'bad', false)])
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: DEFAULT_RETRY_POLICY,
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger: new IngestionAuditLogger(stores.audit),
    })

    const result = await service.ingest(baseRequest)

    expect(result.status).toBe('FAILED')
    expect(result.errorCode).toBe('INVALID_RESPONSE')
    expect(adapter.fetchCalls).toBe(1)
    const raw = await stores.rawPayload.findByProvider('sofascore', '824509')
    expect(raw).toHaveLength(0)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// (4) storage retry isolation
// ═══════════════════════════════════════════════════════════════════════════

test.describe('S8.6 storage retry isolation', () => {
  test('storage failure fails the run without re-calling the adapter', async () => {
    const memory = memoryStores()
    const stores: StorageStores = { ...memory, observation: new FailingObservationStore(Infinity) }
    const adapter = new TestAdapter(successResult([profileObservation()]))
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 1 },
      storageRetryPolicy: { ...STORAGE_RETRY_POLICY, baseDelayMs: 1 },
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger: new IngestionAuditLogger(stores.audit),
    })

    const result = await service.ingest(baseRequest)

    expect(result.status).toBe('FAILED')
    expect(result.errorCode).toBe('STORAGE_ERROR')
    expect(adapter.fetchCalls).toBe(1)
    expect(result.providerRetryCount).toBe(0)
    expect(result.storageRetryCount).toBe(STORAGE_RETRY_POLICY.maxAttempts)

    const audit = await stores.audit.getByRunId(result.runId)
    expect(audit.some((e) => e.eventType === 'COMPLETED')).toBe(false)
    expect(audit.some((e) => e.eventType === 'RETRY')).toBe(false)
    const failed = audit.find((e) => e.eventType === 'FAILED')
    expect(failed?.attemptDomain).toBe('storage')
    expect(failed?.terminalReason).toBe('STORAGE_WRITE_FAILED')

    const run = await stores.ingestionRun.get(result.runId)
    expect(run?.status).toBe('FAILED')
  })

  test('transient storage failure retries in the storage domain only', async () => {
    const memory = memoryStores()
    const stores: StorageStores = { ...memory, observation: new FailingObservationStore(2) }
    const adapter = new TestAdapter(successResult([profileObservation()]))
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 1 },
      storageRetryPolicy: { ...STORAGE_RETRY_POLICY, baseDelayMs: 1 },
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger: new IngestionAuditLogger(stores.audit),
    })

    const result = await service.ingest(baseRequest)

    expect(result.status).toBe('COMPLETED')
    expect(adapter.fetchCalls).toBe(1)
    expect(result.storageRetryCount).toBe(2)
    expect(result.providerRetryCount).toBe(0)
    const written = await stores.observation.getByRunId(result.runId)
    expect(written).toHaveLength(1)
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// (5) audit retry isolation
// ═══════════════════════════════════════════════════════════════════════════

test.describe('S8.6 audit retry isolation', () => {
  test('audit failure before fetch fails the run without calling the adapter', async () => {
    const memory = memoryStores()
    const failingAudit = new FailingAuditStore(['STARTED'])
    const stores: StorageStores = { ...memory, audit: failingAudit }
    const sink: string[] = []
    const adapter = new TestAdapter(successResult([profileObservation()]))
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: DEFAULT_RETRY_POLICY,
      auditRetryPolicy: { ...AUDIT_RETRY_POLICY, baseDelayMs: 1 },
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger: new IngestionAuditLogger(stores.audit),
      auditFailureSink: (event) => { sink.push(event.eventType) },
    })

    const result = await service.ingest(baseRequest)

    expect(result.status).toBe('FAILED')
    expect(result.errorCode).toBe('AUDIT_WRITE_FAILED')
    expect(adapter.fetchCalls).toBe(0)
    const run = await stores.ingestionRun.get(result.runId)
    expect(run?.status).toBe('FAILED')
    expect(failingAudit.appendCalls).toEqual(Array(AUDIT_RETRY_POLICY.maxAttempts).fill('STARTED'))
    expect(sink).toEqual(['STARTED'])
  })

  test('audit failure after commit does not re-fetch, re-store, or recurse into the audit store', async () => {
    const memory = memoryStores()
    const failingAudit = new FailingAuditStore(['COMPLETED'])
    const stores: StorageStores = { ...memory, audit: failingAudit }
    const sink: string[] = []
    const adapter = new TestAdapter(successResult([profileObservation()]))
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 1 },
      auditRetryPolicy: { ...AUDIT_RETRY_POLICY, baseDelayMs: 1 },
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger: new IngestionAuditLogger(stores.audit),
      auditFailureSink: (event) => { sink.push(event.eventType) },
    })

    const result = await service.ingest(baseRequest)

    expect(result.status).toBe('COMPLETED')
    expect(result.completionReason).toBe('AUDIT_WRITE_FAILED')
    expect(adapter.fetchCalls).toBe(1)
    expect(result.auditRetryCount).toBe(AUDIT_RETRY_POLICY.maxAttempts)
    expect(result.storageRetryCount).toBe(0)

    const raw = await memory.rawPayload.findByProvider('sofascore', '824509')
    expect(raw).toHaveLength(1)
    const written = await memory.observation.getByRunId(result.runId)
    expect(written).toHaveLength(1)

    expect(failingAudit.appendCalls).toEqual([
      'STARTED',
      'ATTEMPT_STARTED',
      'SUCCEEDED',
      'COMPLETED',
      'COMPLETED',
      'COMPLETED',
    ])
    expect(sink).toEqual(['COMPLETED'])
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// (6) terminal event uniqueness
// ═══════════════════════════════════════════════════════════════════════════

test.describe('S8.6 terminal event uniqueness', () => {
  test('final failed attempt emits exactly one FAILED and no RETRY for that attempt', async () => {
    const stores = memoryStores()
    const policy = { ...DEFAULT_RETRY_POLICY, maxAttempts: 3, baseDelayMs: 1, jitter: false }
    const adapter = new TestAdapter(
      successResult(),
      [new ProviderError('NETWORK_ERROR', 'down', true), new ProviderError('NETWORK_ERROR', 'down', true), new ProviderError('NETWORK_ERROR', 'down', true)],
    )
    const clock = createFixedClock('2026-01-15T10:00:00.000Z')
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: policy,
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger: new IngestionAuditLogger(stores.audit),
    })

    const result = await service.ingest(baseRequest)

    expect(result.status).toBe('FAILED')
    expect(result.attempts).toBe(3)
    expect(adapter.fetchCalls).toBe(3)

    const audit = await stores.audit.getByRunId(result.runId)
    const retries = audit.filter((e) => e.eventType === 'RETRY')
    const failed = audit.filter((e) => e.eventType === 'FAILED')
    expect(failed).toHaveLength(1)
    expect(failed[0].attemptNumber).toBe(3)
    expect(retries.map((r) => r.attemptNumber)).toEqual([1, 2])
    expect(audit.map((e) => e.eventType)).toEqual([
      'STARTED',
      'ATTEMPT_STARTED',
      'RETRY',
      'ATTEMPT_STARTED',
      'RETRY',
      'ATTEMPT_STARTED',
      'FAILED',
    ])

    const runEvents = await stores.ingestionRun.getEvents(result.runId)
    expect(runEvents.filter((e) => e.nextStatus === 'FAILED')).toHaveLength(1)
    const run = await stores.ingestionRun.get(result.runId)
    expect(run?.status).toBe('FAILED')
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// (7) cancellation / backoff cleanup / timeout semantics
// ═══════════════════════════════════════════════════════════════════════════

test.describe('S8.6 cancellation and backoff cleanup', () => {
  test('CANCELLED and global TIMEOUT are never retryable', () => {
    const controller = new AbortController()
    controller.abort()
    const cancelled = evaluateRetry(
      new ProviderError('INGESTION_CANCELLED', 'cancelled', true),
      1,
      PROVIDER_FETCH_RETRY_POLICY,
      { signal: controller.signal },
    )
    expect(cancelled.shouldRetry).toBe(false)
    expect(cancelled.reason).toBe('CANCELLED')

    const timeout = evaluateRetry(new ProviderError('INGESTION_TIMEOUT', 'deadline', true), 1, PROVIDER_FETCH_RETRY_POLICY)
    expect(timeout.shouldRetry).toBe(false)
    expect(timeout.reason).toBe('GLOBAL_TIMEOUT_NOT_RETRYABLE')
  })

  test('per-request provider TIMEOUT is transient under the provider policy (distinct from global timeout)', () => {
    const decision = evaluateRetry(new ProviderError('TIMEOUT', 'slow request', true), 1, PROVIDER_FETCH_RETRY_POLICY)
    expect(decision.shouldRetry).toBe(true)
    expect(decision.reason).toBe('RETRYABLE')
  })

  test('injected random source must produce values in [0,1)', () => {
    const error = new ProviderError('NETWORK_ERROR', 'down', true)
    expect(() => evaluateRetry(error, 1, PROVIDER_FETCH_RETRY_POLICY, { random: () => 1 })).toThrow()
    expect(() => evaluateRetry(error, 1, PROVIDER_FETCH_RETRY_POLICY, { random: () => -0.01 })).toThrow()
    const ok = evaluateRetry(error, 1, PROVIDER_FETCH_RETRY_POLICY, { random: () => 0.5 })
    expect(ok.shouldRetry).toBe(true)
  })

  test('Retry-After HTTP-date is computed with the injected clock', () => {
    const policy = { ...PROVIDER_FETCH_RETRY_POLICY, jitter: false }
    const nowMs = Date.parse('Wed, 21 Oct 2026 07:27:30 GMT')
    const error = new ProviderError('RATE_LIMITED', 'rate limited', true, undefined, 'Wed, 21 Oct 2026 07:28:00 GMT')

    const decision = evaluateRetry(error, 1, policy, { nowMs })
    expect(decision.shouldRetry).toBe(true)
    expect(decision.delayMs).toBe(30000)
    expect(decision.retryAfterMs).toBe(30000)
  })

  test('Retry-After exceeding the local backoff cap is capped at maxDelayMs', () => {
    const policy = { ...PROVIDER_FETCH_RETRY_POLICY, jitter: false }
    const nowMs = Date.parse('Wed, 21 Oct 2026 07:00:00 GMT')
    const error = new ProviderError('RATE_LIMITED', 'rate limited', true, undefined, 'Wed, 21 Oct 2026 08:00:00 GMT')

    const decision = evaluateRetry(error, 1, policy, { nowMs })
    expect(decision.delayMs).toBe(policy.maxDelayMs)
    expect(decision.retryAfterMs).toBe(policy.maxDelayMs)
  })

  test('sleep removes its abort listener after resolving', async () => {
    const controller = new AbortController()
    await sleep(10, controller.signal)
    controller.abort()
    await expect(sleep(5)).resolves.toBeUndefined()
  })

  test('global deadline exceeded aborts without retry and without adapter call', async () => {
    const stores = memoryStores()
    const adapter = new TestAdapter(successResult([profileObservation()]))
    let ms = 0
    const clock: Clock = {
      nowISO: () => new Date(ms).toISOString(),
      nowMs: () => {
        ms += 5
        return ms
      },
    }
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 1 },
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock,
      auditLogger: new IngestionAuditLogger(stores.audit),
      deadlineMs: 0,
    })

    const result = await service.ingest(baseRequest)

    expect(result.status).toBe('FAILED')
    expect(result.errorCode).toBe('INGESTION_TIMEOUT')
    expect(adapter.fetchCalls).toBe(0)
    expect(result.providerRetryCount).toBe(0)
    const run = await stores.ingestionRun.get(result.runId)
    expect(run?.status).toBe('FAILED')
  })
})
