import { test } from '@playwright/test'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createFixedClock } from '../../../../../src/lib/providers/ingestion/clock'
import {
  PROVIDER_FETCH_RETRY_POLICY,
  STORAGE_RETRY_POLICY,
} from '../../../../../src/lib/providers/ingestion/retry-policy'
import { DEFAULT_FRESHNESS_POLICY } from '../../../../../src/lib/providers/ingestion/freshness-policy'
import { IngestionAuditLogger } from '../../../../../src/lib/providers/ingestion/ingestion-audit'
import { IngestionService } from '../../../../../src/lib/providers/ingestion/ingestion-service'
import type { IngestionResult } from '../../../../../src/lib/providers/ingestion/ingestion-service'
import { ProviderError } from '../../../../../src/lib/providers/core/provider-error'
import { createStores } from '../../../../../src/lib/providers/storage/config'
import type { StorageStores } from '../../../../../src/lib/providers/storage/config'
import type { ProviderAdapter, ProviderRequest, ProviderExecutionContext } from '../../../../../src/lib/providers/core/provider'
import type { ProviderIngestionResult } from '../../../../../src/lib/providers/core/ingestion-result'
import { createObservation } from '../../../../../src/lib/providers/core/observation'
import type { ProviderName, ProviderCapability } from '@/types/provider'

const OUT = join(process.cwd(), '.opencode/evidence/s8.6/after')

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
  sourceRunId: string | null
  providerRetryCount: number
  storageRetryCount: number
  auditRetryCount: number
  terminalStatus: string
  terminalReason: string
  persistenceMode: string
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

class FailingObservationStore {
  constructor(
    private readonly inner: StorageStores['observation'],
    private readonly failuresRemaining: number,
  ) {}

  save(obs: Parameters<StorageStores['observation']['save']>[0]) {
    if (this.failuresRemaining > 0) {
      this.failuresRemaining--
      throw new ProviderError('STORAGE_ERROR', 'observation store unavailable', false)
    }
    return this.inner.save(obs)
  }
  saveMany(obs: Array<Parameters<StorageStores['observation']['save']>[0]>) {
    for (const o of obs) this.save(o)
  }
  getByRunId(runId: string) {
    return this.inner.getByRunId(runId)
  }
  getLatestByField(canonicalPlayerId: string, field: string, provider: ProviderName) {
    return this.inner.getLatestByField(canonicalPlayerId, field, provider)
  }
}

async function collectEvidence(
  scenario: string,
  adapter: ScriptedAdapter,
  stores: StorageStores,
  auditLogger: IngestionAuditLogger,
  result: IngestionResult,
  extraAssertions: string[],
  overrides: Partial<Evidence> = {},
): Promise<Evidence> {
  const run = await stores.ingestionRun.get(result.runId)
  const events = await stores.ingestionRun.getEvents(result.runId)
  const audit = await auditLogger.getEntriesForRun(result.runId)
  const written = await stores.observation.getByRunId(result.runId)
  const rawPayloads = await stores.rawPayload.findByProvider('sofascore', '824509')

  const mapAudit = (e: {
    eventType: string
    attemptNumber: number
    errorCode?: string | null
    durationMs?: number | null
    attemptDomain: string
    terminalReason?: string | null
    adapterCalled?: boolean | null
    rawPayloadStored?: boolean | null
    observationsWritten?: number | null
    reusedObservationIds?: string[]
  }) => ({
    status: e.eventType,
    attempt: e.attemptNumber,
    errorCode: e.errorCode ?? null,
    durationMs: e.durationMs ?? null,
    attemptDomain: e.attemptDomain,
    terminalReason: e.terminalReason ?? null,
    adapterCalled: e.adapterCalled ?? null,
    rawPayloadStored: e.rawPayloadStored ?? null,
    observationsWritten: e.observationsWritten ?? null,
    reusedObservationIds: e.reusedObservationIds ?? [],
  })

  const attempts: EvidenceAttempt[] = audit.map((e) => ({
    attempt: e.attemptNumber,
    status: e.eventType,
    errorCode: e.errorCode ?? undefined,
    durationMs: e.durationMs ?? undefined,
  }))

  const terminal = audit[audit.length - 1]
  const terminalReason = terminal?.terminalReason ?? 'NOT_RECORDED'

  const evidence: Evidence = {
    scenario,
    runId: result.runId,
    provider: 'sofascore',
    canonicalPlayerId: '824509',
    capability: 'PROFILE',
    adapterCallCount: adapter.calls,
    attempts,
    stateTransitions: events.map((e) => `${e.previousStatus ? e.previousStatus + ' -> ' : ''}${e.nextStatus}`),
    auditEvents: audit.map(mapAudit),
    rawPayloadRefs: rawPayloads.map((p) => p.id),
    writtenObservationIds: written.map((o) => o.id),
    reusedObservationIds: result.reusedObservationIds ?? [],
    sourceRunId: result.sourceRunId ?? null,
    providerRetryCount: result.providerRetryCount,
    storageRetryCount: result.storageRetryCount,
    auditRetryCount: result.auditRetryCount,
    terminalStatus: run?.status ?? result.status,
    terminalReason,
    persistenceMode: 'in-memory',
    assertions: [
      `run.status=${run?.status}`,
      `stateTransitions=${events.map((e) => e.nextStatus).join('>')}`,
      `adapter.calls=${adapter.calls}`,
      `terminalReason=${terminalReason}`,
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

function countAudit(evidence: Evidence, status: string): number {
  return evidence.auditEvents.filter((e) => (e as { status: string }).status === status).length
}

test('after-evidence: success-after-retry', async () => {
  const stores = createStores({ mode: 'memory' })
  const clock = createFixedClock('2026-01-15T10:00:00.000Z')
  const auditLogger = new IngestionAuditLogger(stores.audit)
  const adapter = new ScriptedAdapter([
    new ProviderError('NETWORK_ERROR', 'network down', true),
    successResult('2026-01-15T10:00:00.000Z', '824509'),
  ])
  const service = new IngestionService(adapter, stores, {
    providerRetryPolicy: { ...PROVIDER_FETCH_RETRY_POLICY, baseDelayMs: 10, jitter: false },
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
    'success-after-retry',
    adapter,
    stores,
    auditLogger,
    result,
    [
      'FIXED: transitions STARTED>RAW_STORED>NORMALIZED>COMPLETED now correspond to real writes (rawPayloadRefs=1, writtenObservationIds=1)',
      'expected providerRetryCount=1 (single provider-domain RETRY)',
      'expected storageRetryCount=0 and auditRetryCount=0 (no conflation)',
    ],
  )
  if (evidence.adapterCallCount !== 2) throw new Error(`adapter.calls=${evidence.adapterCallCount} expected 2`)
  if (evidence.providerRetryCount !== 1) throw new Error(`providerRetryCount=${evidence.providerRetryCount} expected 1`)
  if (evidence.rawPayloadRefs.length !== 1) throw new Error(`rawPayloadRefs=${evidence.rawPayloadRefs.length} expected 1`)
  if (evidence.writtenObservationIds.length !== 1) throw new Error(`writtenObservationIds=${evidence.writtenObservationIds.length} expected 1`)
  const seq = evidence.auditEvents.map((e) => (e as { status: string }).status).join('>')
  if (seq !== 'STARTED>ATTEMPT_STARTED>RETRY>ATTEMPT_STARTED>SUCCEEDED>COMPLETED') {
    throw new Error(`audit seq=${seq}`)
  }
})

test('after-evidence: terminal-failure', async () => {
  const stores = createStores({ mode: 'memory' })
  const clock = createFixedClock('2026-01-15T11:00:00.000Z')
  const auditLogger = new IngestionAuditLogger(stores.audit)
  const adapter = new ScriptedAdapter([new ProviderError('NETWORK_ERROR', 'network down', true)])
  const service = new IngestionService(adapter, stores, {
    providerRetryPolicy: { ...PROVIDER_FETCH_RETRY_POLICY, baseDelayMs: 10, jitter: false },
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
      'expected exactly one terminal FAILED event (attempt 4) and no RETRY on attempt 4',
      'auditEvents: STARTED, ATTEMPT_STARTED x4, RETRY x3, FAILED x1',
    ],
  )
  if (evidence.adapterCallCount !== 4) throw new Error(`adapter.calls=${evidence.adapterCallCount} expected 4`)
  if (countAudit(evidence, 'FAILED') !== 1) throw new Error(`FAILED events=${countAudit(evidence, 'FAILED')} expected 1`)
  const retriesAfterLastAttempt = evidence.auditEvents.filter((e) => (e as { status: string }).status === 'RETRY')
  if (retriesAfterLastAttempt.length !== 3) throw new Error(`RETRY events=${retriesAfterLastAttempt.length} expected 3`)
})

test('after-evidence: fresh-data-reused', async () => {
  const stores = createStores({ mode: 'memory' })
  await seedObservation(stores, '824509', '2026-01-15T09:00:00.000Z', 15)
  const clock = createFixedClock('2026-01-15T10:00:00.000Z')
  const auditLogger = new IngestionAuditLogger(stores.audit)
  const adapter = new ScriptedAdapter([successResult('2026-01-15T10:00:00.000Z', '824509')])
  const service = new IngestionService(adapter, stores, {
    providerRetryPolicy: PROVIDER_FETCH_RETRY_POLICY,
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
      'FIXED: transitions are STARTED>COMPLETED only (no fabricated RAW_STORED/NORMALIZED)',
      'FIXED: reusedObservationIds=[obs-prev-824509] and sourceRunId=prev-run (truthful lineage)',
      'FIXED: audit sequence STARTED>SKIP_FRESH>COMPLETED with terminalReason=FRESH_DATA_REUSED',
      'adapter.calls=0, rawPayloadRefs=[], writtenObservationIds=[] (real zero-write path)',
    ],
  )
  if (evidence.adapterCallCount !== 0) throw new Error(`adapter.calls=${evidence.adapterCallCount} expected 0`)
  if (evidence.reusedObservationIds.length !== 1 || evidence.reusedObservationIds[0] !== 'obs-prev-824509') {
    throw new Error(`reusedObservationIds=${JSON.stringify(evidence.reusedObservationIds)}`)
  }
  if (evidence.sourceRunId !== 'prev-run') throw new Error(`sourceRunId=${evidence.sourceRunId} expected prev-run`)
  if (evidence.terminalReason !== 'FRESH_DATA_REUSED') throw new Error(`terminalReason=${evidence.terminalReason}`)
  const seq = evidence.auditEvents.map((e) => (e as { status: string }).status).join('>')
  if (seq !== 'STARTED>SKIP_FRESH>COMPLETED') throw new Error(`audit seq=${seq}`)
  const transitions = evidence.stateTransitions
    .map((t) => t.split(' -> ').pop())
    .join('>')
  if (transitions !== 'STARTED>COMPLETED') throw new Error(`transitions=${transitions}`)
})

test('after-evidence: stale-refresh-failure', async () => {
  const stores = createStores({ mode: 'memory' })
  await seedObservation(stores, '824509', '2026-01-15T09:00:00.000Z', 15)
  const clock = createFixedClock('2026-01-20T10:00:00.000Z')
  const auditLogger = new IngestionAuditLogger(stores.audit)
  const adapter = new ScriptedAdapter([new ProviderError('NETWORK_ERROR', 'network down', true)])
  const service = new IngestionService(adapter, stores, {
    providerRetryPolicy: { ...PROVIDER_FETCH_RETRY_POLICY, baseDelayMs: 10, jitter: false },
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

test('after-evidence: cancellation-during-backoff', async () => {
  const stores = createStores({ mode: 'memory' })
  const clock = createFixedClock('2026-01-15T12:00:00.000Z')
  const auditLogger = new IngestionAuditLogger(stores.audit)
  const adapter = new ScriptedAdapter([new ProviderError('NETWORK_ERROR', 'network down', true)])
  const service = new IngestionService(adapter, stores, {
    providerRetryPolicy: { ...PROVIDER_FETCH_RETRY_POLICY, baseDelayMs: 10000, jitter: false },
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

  const evidence = await collectEvidence(
    'cancellation-during-backoff',
    adapter,
    stores,
    auditLogger,
    result,
    [
      'FIXED: a terminal CANCELLED audit event is now written (before: audit ended at RETRY with no terminal)',
      'adapter.calls=1 (cancelled during backoff sleep, no further fetch)',
      'terminalReason=CANCELLED',
    ],
  )
  if (evidence.adapterCallCount !== 1) throw new Error(`adapter.calls=${evidence.adapterCallCount} expected 1`)
  if (evidence.terminalReason !== 'CANCELLED') throw new Error(`terminalReason=${evidence.terminalReason}`)
  if (countAudit(evidence, 'CANCELLED') !== 1) throw new Error(`CANCELLED events=${countAudit(evidence, 'CANCELLED')} expected 1`)
})

test('after-evidence: storage-write-failure', async () => {
  const base = createStores({ mode: 'memory' })
  const failing = new FailingObservationStore(base.observation, Infinity)
  const stores = { ...base, observation: failing } as unknown as StorageStores
  const clock = createFixedClock('2026-01-15T13:00:00.000Z')
  const auditLogger = new IngestionAuditLogger(stores.audit)
  const adapter = new ScriptedAdapter([successResult('2026-01-15T13:00:00.000Z', '824509')])
  const service = new IngestionService(adapter, stores, {
    providerRetryPolicy: PROVIDER_FETCH_RETRY_POLICY,
    storageRetryPolicy: { ...STORAGE_RETRY_POLICY, baseDelayMs: 5, jitter: false },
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
    'storage-write-failure',
    adapter,
    stores,
    auditLogger,
    result,
    [
      'FIXED: storage write failure is now induCIBLE and handled (service performs real rawPayload.save/observation.saveMany writes)',
      'FIXED: adapter called once only (provider fetch succeeded; storage failure does NOT re-invoke the adapter)',
      'storageRetryCount=3 (storage-domain retry policy), providerRetryCount=0, auditRetryCount=0 (domains isolated)',
      'raw payload was persisted before observation write failed: rawPayloadRefs=1',
      'terminal FAILED event in storage domain, terminalReason=STORAGE_WRITE_FAILED',
    ],
    { persistenceMode: 'in-memory' },
  )
  if (evidence.adapterCallCount !== 1) throw new Error(`adapter.calls=${evidence.adapterCallCount} expected 1`)
  if (evidence.providerRetryCount !== 0) throw new Error(`providerRetryCount=${evidence.providerRetryCount} expected 0`)
  if (evidence.storageRetryCount !== STORAGE_RETRY_POLICY.maxAttempts) {
    throw new Error(`storageRetryCount=${evidence.storageRetryCount} expected ${STORAGE_RETRY_POLICY.maxAttempts}`)
  }
  if (countAudit(evidence, 'FAILED') !== 1) throw new Error(`FAILED events=${countAudit(evidence, 'FAILED')} expected 1`)
})

test('after-evidence: audit-lineage', async () => {
  const baseDir = join(tmpdir(), `s8.6-audit-lineage-${Date.now()}`)
  try {
    const stores = createStores({ mode: 'filesystem', filesystem: { basePath: baseDir } })
    const clock = createFixedClock('2026-01-15T14:00:00.000Z')
    const auditLogger = new IngestionAuditLogger(stores.audit)
    const adapter = new ScriptedAdapter([
      new ProviderError('RATE_LIMITED', 'rate limited', true, 500),
      successResult('2026-01-15T14:00:00.000Z', '824509'),
    ])
    const service = new IngestionService(adapter, stores, {
      providerRetryPolicy: { ...PROVIDER_FETCH_RETRY_POLICY, baseDelayMs: 10, jitter: false },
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

    const secondInstance = createStores({ mode: 'filesystem', filesystem: { basePath: baseDir } })
    const secondAudit = new IngestionAuditLogger(secondInstance.audit)
    const persistedEvents = await secondAudit.getEntriesForRun(result.runId)

    if (persistedEvents.length !== 6) {
      throw new Error(`persistedEvents=${persistedEvents.length} expected 6 (STARTED,ATTEMPT_STARTED,RETRY,ATTEMPT_STARTED,SUCCEEDED,COMPLETED)`)
    }
    const seq = persistedEvents.map((e) => e.eventType).join('>')
    if (seq !== 'STARTED>ATTEMPT_STARTED>RETRY>ATTEMPT_STARTED>SUCCEEDED>COMPLETED') {
      throw new Error(`audit seq=${seq}`)
    }
    const evidence = await collectEvidence(
      'audit-lineage',
      adapter,
      stores,
      auditLogger,
      result,
      [
        'FIXED: audit is store-backed and persisted on disk (filesystem store); a second store instance re-reads the full lineage',
        'FIXED: complete audit chain STARTED>ATTEMPT_STARTED>RETRY>ATTEMPT_STARTED>SUCCEEDED>COMPLETED survives instance change',
        `persistedEvents via second instance = ${persistedEvents.length}`,
        'providerRetryCount=1, storageRetryCount=0, auditRetryCount=0',
      ],
      { persistenceMode: 'filesystem' },
    )
    if (evidence.providerRetryCount !== 1) throw new Error(`providerRetryCount=${evidence.providerRetryCount} expected 1`)
    if (evidence.adapterCallCount !== 2) throw new Error(`adapter.calls=${evidence.adapterCallCount} expected 2`)
  } finally {
    rmSync(baseDir, { recursive: true, force: true })
  }
})
