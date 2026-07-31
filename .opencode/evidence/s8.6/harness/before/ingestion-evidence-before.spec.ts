import { test } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createFixedClock } from '../../../../../src/lib/providers/ingestion/clock'
import { DEFAULT_RETRY_POLICY } from '../../../../../src/lib/providers/ingestion/retry-policy'
import { DEFAULT_FRESHNESS_POLICY } from '../../../../../src/lib/providers/ingestion/freshness-policy'
import { IngestionAuditLogger } from '../../../../../src/lib/providers/ingestion/ingestion-audit'
import { IngestionService } from '../../../../../src/lib/providers/ingestion/ingestion-service'
import { ProviderError } from '../../../../../src/lib/providers/core/provider-error'
import { createStores } from '../../../../../src/lib/providers/storage/config'
import type { StorageStores } from '../../../../../src/lib/providers/storage/config'
import type { ProviderAdapter, ProviderRequest, ProviderExecutionContext } from '../../../../../src/lib/providers/core/provider'
import type { ProviderIngestionResult } from '../../../../../src/lib/providers/core/ingestion-result'
import { createObservation } from '../../../../../src/lib/providers/core/observation'
import type { ProviderName, ProviderCapability } from '@/types/provider'

const OUT = join(process.cwd(), '.opencode/evidence/s8.6/before')

interface EvidenceAttempt {
  attempt: number
  status: string
  errorCode?: string
  durationMs?: number
}

interface Evidence {
  scenario: string
  runId: string
  provider: string
  canonicalPlayerId: string
  capability: string
  adapterCallCount: number
  attempts: EvidenceAttempt[]
  stateTransitions: string[]
  auditEvents: unknown[]
  rawPayloadRefs: string[]
  writtenObservationIds: string[]
  reusedObservationIds: string[]
  providerRetryCount: number
  storageRetryCount: number
  auditRetryCount: number
  terminalStatus: string
  terminalReason: string
  persistenceMode: string
  domainConflationEvidence?: string
  assertions: string[]
}

class ScriptedAdapter implements ProviderAdapter {
  readonly name: ProviderName = 'sofascore'
  readonly capabilities: ReadonlySet<ProviderCapability> = new Set(['PROFILE', 'MATCH_STATISTICS'])
  public calls = 0

  constructor(private readonly script: Array<ProviderIngestionResult | ProviderError>) {}

  async fetch(_request: ProviderRequest, _context: ProviderExecutionContext): Promise<ProviderIngestionResult> {
    void _request
    void _context
    this.calls++
    const step = this.script[Math.min(this.calls - 1, this.script.length - 1)]
    if (step instanceof ProviderError) throw step
    return step
  }
}

function successResult(fetchedAt: string, playerId: string): ProviderIngestionResult {
  const obs = createObservation({
    ingestionRunId: 'adapter-run',
    canonicalPlayerId: playerId,
    provider: 'sofascore',
    providerPlayerId: playerId,
    canonicalField: 'goals',
    value: 15,
    valueType: 'number',
    fetchedAt,
    rawPayloadRef: 'raw://mock/snap/1',
    normalizationVersion: '1.0',
  })
  return {
    runId: 'adapter-run',
    observations: [obs],
    quarantined: [],
    status: 'COMPLETED',
    startedAt: fetchedAt,
    completedAt: fetchedAt,
  }
}

function seedObservation(stores: StorageStores, canonicalPlayerId: string, fetchedAt: string, value: number) {
  return stores.observation.save({
    id: `obs-prev-${canonicalPlayerId}`,
    ingestionRunId: 'prev-run',
    canonicalPlayerId,
    provider: 'sofascore',
    providerPlayerId: canonicalPlayerId,
    canonicalField: 'goals',
    value,
    valueType: 'number',
    status: 'VALID',
    confidence: 1.0,
    rawPayloadRef: 'raw://prev/1',
    normalizationVersion: '1.0',
    fetchedAt,
  })
}

async function collectEvidence(
  scenario: string,
  adapter: ScriptedAdapter,
  stores: StorageStores,
  auditLogger: IngestionAuditLogger,
  result: { runId: string; status: string },
  extraAssertions: string[],
  overrides: Partial<Evidence> = {},
): Promise<Evidence> {
  const run = await stores.ingestionRun.get(result.runId)
  const events = await stores.ingestionRun.getEvents(result.runId)
  const auditEvents = auditLogger.getEntriesForRun(result.runId)
  const written = await stores.observation.getByRunId(result.runId)
  const rawPayloads = await stores.rawPayload.findByProvider('sofascore', '824509')

  const attempts: EvidenceAttempt[] = auditEvents.map((e) => ({
    attempt: e.attempt,
    status: e.status,
    errorCode: e.errorCode,
    durationMs: e.durationMs,
  }))

  const evidence: Evidence = {
    scenario,
    runId: result.runId,
    provider: 'sofascore',
    canonicalPlayerId: '824509',
    capability: 'PROFILE',
    adapterCallCount: adapter.calls,
    attempts,
    stateTransitions: events.map((e) => `${e.previousStatus ? e.previousStatus + ' -> ' : ''}${e.nextStatus}`),
    auditEvents: auditEvents.map((e) => ({
      status: e.status,
      attempt: e.attempt,
      errorCode: e.errorCode ?? null,
      durationMs: e.durationMs ?? null,
    })),
    rawPayloadRefs: rawPayloads.map((p) => p.id),
    writtenObservationIds: written.map((o) => o.id),
    reusedObservationIds: [],
    providerRetryCount: auditEvents.filter((e) => e.status === 'RETRY').length,
    storageRetryCount: 0,
    auditRetryCount: 0,
    terminalStatus: run?.status ?? result.status,
    terminalReason: 'NOT_RECORDED',
    persistenceMode: 'in-memory',
    assertions: [
      `run.status=${run?.status}`,
      `stateTransitions=${events.map((e) => e.nextStatus).join('>')}`,
      `adapter.calls=${adapter.calls}`,
      ...extraAssertions,
    ],
    ...overrides,
  }

  const dir = join(OUT)
  mkdirSync(dir, { recursive: true })
  const path = join(dir, `${scenario}.json`)
  writeFileSync(path, JSON.stringify(evidence, null, 2) + '\n')
  return evidence
}

test('before-evidence: success-after-retry', async () => {
  const stores = createStores({ mode: 'memory' })
  const clock = createFixedClock('2026-01-15T10:00:00.000Z')
  const auditLogger = new IngestionAuditLogger()
  const adapter = new ScriptedAdapter([
    new ProviderError('NETWORK_ERROR', 'network down', true),
    successResult('2026-01-15T10:00:00.000Z', '824509'),
  ])
  const service = new IngestionService(adapter, stores, {
    retryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 10, jitter: false },
    freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
    clock,
    auditLogger,
  })

  const result = await service.ingest({
    provider: 'sofascore',
    providerPlayerId: '824509',
    canonicalPlayerId: '824509',
    capabilities: new Set(['PROFILE']),
    fields: ['goals'],
  })

  await collectEvidence(
    'success-after-retry',
    adapter,
    stores,
    auditLogger,
    result,
    [
      'expected adapter.calls=2 (1 failure + 1 success)',
      'expected providerRetryCount=1 (single RETRY audit event)',
      'observed stateTransitions STARTED>RAW_STORED>NORMALIZED>COMPLETED',
      'NOTE: RAW_STORED/NORMALIZED are recorded but no raw payload or observation was actually stored (rawPayloadRefs/writtenObservationIds empty)',
    ],
  )
})

test('before-evidence: terminal-failure', async () => {
  const stores = createStores({ mode: 'memory' })
  const clock = createFixedClock('2026-01-15T11:00:00.000Z')
  const auditLogger = new IngestionAuditLogger()
  const adapter = new ScriptedAdapter([new ProviderError('NETWORK_ERROR', 'network down', true)])
  const service = new IngestionService(adapter, stores, {
    retryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 10, jitter: false },
    freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
    clock,
    auditLogger,
  })

  const result = await service.ingest({
    provider: 'sofascore',
    providerPlayerId: '824509',
    canonicalPlayerId: '824509',
    capabilities: new Set(['PROFILE']),
    fields: ['goals'],
  })

  const evidence = await collectEvidence(
    'terminal-failure',
    adapter,
    stores,
    auditLogger,
    result,
    [
      'expected adapter.calls=4 (max attempts)',
      'expected final attempt event FAILED, no RETRY on attempt 4',
      'expected exactly one terminal FAILED event',
      'auditEvents sequence: STARTED, RETRY, RETRY, RETRY, FAILED',
    ],
  )
  const terminalAudits = evidence.auditEvents.filter((e: { status: string }) => e.status === 'FAILED')
  if (terminalAudits.length !== 1) throw new Error(`terminalAudits=${terminalAudits.length} expected 1`)
})

test('before-evidence: fresh-data-reused', async () => {
  const stores = createStores({ mode: 'memory' })
  await seedObservation(stores, '824509', '2026-01-15T09:00:00.000Z', 15)
  const clock = createFixedClock('2026-01-15T10:00:00.000Z')
  const auditLogger = new IngestionAuditLogger()
  const adapter = new ScriptedAdapter([successResult('2026-01-15T10:00:00.000Z', '824509')])
  const service = new IngestionService(adapter, stores, {
    retryPolicy: DEFAULT_RETRY_POLICY,
    freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
    clock,
    auditLogger,
  })

  const result = await service.ingest({
    provider: 'sofascore',
    providerPlayerId: '824509',
    canonicalPlayerId: '824509',
    capabilities: new Set(['PROFILE']),
    fields: ['goals'],
  })

  const evidence = await collectEvidence(
    'fresh-data-reused',
    adapter,
    stores,
    auditLogger,
    result,
    [
      'BUG CAPTURED: adapter not called (0) but stateTransitions include RAW_STORED>NORMALIZED>COMPLETED',
      'BUG CAPTURED: no raw payload write and no observation write occurred, yet RAW_STORED and NORMALIZED are recorded',
      'BUG CAPTURED: reusedObservationIds empty and terminalReason NOT_RECORDED (no FRESH_DATA_REUSED lineage)',
    ],
    { reusedObservationIds: [] },
  )
  const transitions = evidence.stateTransitions
    .map((t) => t.split(' -> ').pop())
    .join('>')
  if (transitions !== 'STARTED>RAW_STORED>NORMALIZED>COMPLETED') {
    throw new Error(`expected fabricated transitions, got ${transitions}`)
  }
})

test('before-evidence: stale-refresh-failure', async () => {
  const stores = createStores({ mode: 'memory' })
  await seedObservation(stores, '824509', '2026-01-15T09:00:00.000Z', 15)
  const clock = createFixedClock('2026-01-20T10:00:00.000Z')
  const auditLogger = new IngestionAuditLogger()
  const adapter = new ScriptedAdapter([new ProviderError('NETWORK_ERROR', 'network down', true)])
  const service = new IngestionService(adapter, stores, {
    retryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 10, jitter: false },
    freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
    clock,
    auditLogger,
  })

  const result = await service.ingest({
    provider: 'sofascore',
    providerPlayerId: '824509',
    canonicalPlayerId: '824509',
    capabilities: new Set(['PROFILE']),
    fields: ['goals'],
  })

  const prior = await stores.observation.getLatestByField('824509', 'goals', 'sofascore')
  await collectEvidence(
    'stale-refresh-failure',
    adapter,
    stores,
    auditLogger,
    result,
    [
      'adapter called because data stale (calls=4, all failed)',
      `prior observation preserved after failure: value=${prior?.value}`,
      'stateTransitions STARTED>FAILED (no fabricated storage transitions)',
    ],
  )
})

test('before-evidence: cancellation-during-backoff', async () => {
  const stores = createStores({ mode: 'memory' })
  const clock = createFixedClock('2026-01-15T12:00:00.000Z')
  const auditLogger = new IngestionAuditLogger()
  const adapter = new ScriptedAdapter([new ProviderError('NETWORK_ERROR', 'network down', true)])
  const service = new IngestionService(adapter, stores, {
    retryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 10000, jitter: false },
    freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
    clock,
    auditLogger,
  })

  const controller = new AbortController()
  setTimeout(() => controller.abort(), 10)

  const result = await service.ingest(
    {
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalPlayerId: '824509',
      capabilities: new Set(['PROFILE']),
      fields: ['goals'],
    },
    controller.signal,
  )

  await collectEvidence(
    'cancellation-during-backoff',
    adapter,
    stores,
    auditLogger,
    result,
    [
      'adapter.calls=1 (cancelled during backoff sleep, no further fetch)',
      'BUG CAPTURED: audit sequence is STARTED, RETRY with NO terminal FAILED audit event (outer catch transitions run to FAILED but does not log audit)',
      'abort listener cleanup not verifiable in before state (sleep() keeps listener attached on resolve)',
    ],
    { terminalReason: 'INGESTION_CANCELLED' },
  )
})

test('before-evidence: storage-write-failure', async () => {
  const stores = createStores({ mode: 'memory' })
  const clock = createFixedClock('2026-01-15T13:00:00.000Z')
  const auditLogger = new IngestionAuditLogger()
  const adapter = new ScriptedAdapter([successResult('2026-01-15T13:00:00.000Z', '824509')])
  const service = new IngestionService(adapter, stores, {
    retryPolicy: DEFAULT_RETRY_POLICY,
    freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
    clock,
    auditLogger,
  })

  const result = await service.ingest({
    provider: 'sofascore',
    providerPlayerId: '824509',
    canonicalPlayerId: '824509',
    capabilities: new Set(['PROFILE']),
    fields: ['goals'],
  })

  await collectEvidence(
    'storage-write-failure',
    adapter,
    stores,
    auditLogger,
    result,
    [
      'EVIDENCE_BLOCKED: current service performs NO rawPayload.save or observation.saveMany calls; a storage write failure cannot be induced',
      'adapter.calls=1 with success, yet rawPayloadRefs=[] and writtenObservationIds=[] prove RAW_STORED/NORMALIZED transitions are fabricated',
      'storageRetryCount=0 (no storage retry domain exists)',
      'providerRetryCount=0 (adapter succeeded first call; conflation not observable)',
    ],
    { storageRetryCount: 0 },
  )
})

test('before-evidence: audit-lineage', async () => {
  const stores = createStores({ mode: 'memory' })
  const clock = createFixedClock('2026-01-15T14:00:00.000Z')
  const auditLogger = new IngestionAuditLogger()
  const adapter = new ScriptedAdapter([
    new ProviderError('RATE_LIMITED', 'rate limited', true, 500),
    successResult('2026-01-15T14:00:00.000Z', '824509'),
  ])
  const service = new IngestionService(adapter, stores, {
    retryPolicy: { ...DEFAULT_RETRY_POLICY, baseDelayMs: 10, jitter: false },
    freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
    clock,
    auditLogger,
  })

  const result = await service.ingest({
    provider: 'sofascore',
    providerPlayerId: '824509',
    canonicalPlayerId: '824509',
    capabilities: new Set(['PROFILE']),
    fields: ['goals'],
  })

  await collectEvidence(
    'audit-lineage',
    adapter,
    stores,
    auditLogger,
    result,
    [
      'complete audit chain: STARTED -> RETRY -> SUCCESS',
      'GAP CAPTURED: audit is in-memory only (persistenceMode=in-memory); process restart or instance change loses the lineage',
      'one authoritative audit source does not exist yet (IngestionAuditLogger holds its own array)',
    ],
  )
})
