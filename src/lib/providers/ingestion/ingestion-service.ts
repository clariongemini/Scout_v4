import type { ProviderName, ProviderCapability, CanonicalPlayerField } from '@/types/provider'
import type { ProviderAdapter, ProviderExecutionContext } from '../core/provider'
import type { ProviderIngestionResult } from '../core/ingestion-result'
import { ProviderError, isProviderError } from '../core/provider-error'
import type { StorageStores } from '../storage'
import type { ObservationRecord, RawPayloadEntry } from '../storage/types'
import type { NewIngestionAuditEvent, AuditAttemptDomain, IngestionAuditEventType } from '../storage/audit-store'
import type { Clock } from './clock'
import type { RetryPolicy } from './retry-policy'
import { STORAGE_RETRY_POLICY, AUDIT_RETRY_POLICY, evaluateRetry, sleep } from './retry-policy'
import type { FreshnessPolicy } from './freshness-policy'
import { checkFreshness } from './freshness-policy'
import type { IngestionAuditLogger, AuditFailureSink } from './ingestion-audit'

export interface IngestionRequest {
  provider: ProviderName
  providerPlayerId: string
  canonicalPlayerId: string
  capabilities: ReadonlySet<ProviderCapability>
  fields: CanonicalPlayerField[]
}

export interface IngestionResult {
  runId: string
  status: 'COMPLETED' | 'PARTIAL' | 'FAILED'
  observations: ObservationRecord[]
  quarantined: unknown[]
  attempts: number
  totalDurationMs: number
  completionReason?: string
  errorCode?: string
  sourceRunId?: string
  adapterCalled: boolean
  rawPayloadStored: boolean
  observationsWritten: number
  reusedObservationIds: string[]
  providerRetryCount: number
  storageRetryCount: number
  auditRetryCount: number
}

export interface IngestionServiceConfig {
  providerRetryPolicy: RetryPolicy
  storageRetryPolicy?: RetryPolicy
  auditRetryPolicy?: RetryPolicy
  freshnessPolicy: FreshnessPolicy
  clock: Clock
  auditLogger: IngestionAuditLogger
  auditFailureSink?: AuditFailureSink
  deadlineMs?: number
}

interface RetryCounters {
  providerRetry: number
  storageRetry: number
  auditRetry: number
}

interface FieldFreshness {
  status: 'fresh' | 'stale' | 'missing'
  observation: ObservationRecord | null
}

export class IngestionService {
  private readonly storageRetryPolicy: RetryPolicy
  private readonly auditRetryPolicy: RetryPolicy

  constructor(
    private readonly adapter: ProviderAdapter,
    private readonly stores: StorageStores,
    private readonly config: IngestionServiceConfig,
  ) {
    this.storageRetryPolicy = config.storageRetryPolicy ?? STORAGE_RETRY_POLICY
    this.auditRetryPolicy = config.auditRetryPolicy ?? AUDIT_RETRY_POLICY
  }

  async ingest(request: IngestionRequest, signal?: AbortSignal): Promise<IngestionResult> {
    const requestId = `ingest-${request.provider}-${request.providerPlayerId}`
    const startedAt = this.config.clock.nowISO()
    const startedAtMs = this.config.clock.nowMs()
    const runId = `${requestId}-${startedAt}`
    const counters: RetryCounters = { providerRetry: 0, storageRetry: 0, auditRetry: 0 }

    const base = {
      runId,
      provider: request.provider,
      providerPlayerId: request.providerPlayerId,
      canonicalPlayerId: request.canonicalPlayerId,
      correlationId: requestId,
    }

    await this.stores.ingestionRun.create({
      runId,
      providerName: request.provider,
      providerPlayerId: request.providerPlayerId,
      status: 'STARTED',
      startedAt,
    })

    const startedAuditOk = await this.writeAudit(
      this.auditEvent(base, 'STARTED', 'provider', 1, {
        adapterCalled: false,
        rawPayloadStored: false,
        observationsWritten: 0,
        reusedObservationIds: [],
        metadata: { requestedCapabilities: [...request.capabilities] },
      }),
      counters,
      signal,
    )

    if (!startedAuditOk) {
      await this.stores.ingestionRun.transition(runId, 'FAILED', 'AUDIT_WRITE_FAILED')
      return this.failedResult(runId, request, startedAtMs, counters, 'AUDIT_WRITE_FAILED')
    }

    const freshness = await this.checkFieldFreshness(request, startedAtMs)
    const requestedFields = request.fields.length > 0
    const allFresh = requestedFields && freshness.every((f) => f.status === 'fresh')

    if (allFresh) {
      const reusedObservationIds = freshness
        .map((f) => f.observation)
        .filter((o): o is ObservationRecord => o !== null)
        .map((o) => o.id)
      const sourceRunId = freshness
        .map((f) => f.observation)
        .find((o): o is ObservationRecord => o !== null && o.ingestionRunId !== runId)?.ingestionRunId

      await this.writeAudit(
        this.auditEvent(base, 'SKIP_FRESH', 'provider', 1, {
          adapterCalled: false,
          rawPayloadStored: false,
          observationsWritten: 0,
          reusedObservationIds,
          metadata: { reusedFromRunId: sourceRunId ?? null },
        }),
        counters,
        signal,
      )
      await this.stores.ingestionRun.transition(runId, 'COMPLETED')
      await this.writeAudit(
        this.auditEvent(base, 'COMPLETED', 'provider', 1, {
          terminalReason: 'FRESH_DATA_REUSED',
          adapterCalled: false,
          rawPayloadStored: false,
          observationsWritten: 0,
          reusedObservationIds,
        }),
        counters,
        signal,
      )

      return {
        runId,
        status: 'COMPLETED',
        observations: [],
        quarantined: [],
        attempts: 1,
        totalDurationMs: 0,
        completionReason: 'FRESH_DATA_REUSED',
        sourceRunId,
        adapterCalled: false,
        rawPayloadStored: false,
        observationsWritten: 0,
        reusedObservationIds,
        providerRetryCount: counters.providerRetry,
        storageRetryCount: counters.storageRetry,
        auditRetryCount: counters.auditRetry,
      }
    }

    let attempt = 1
    let lastError: ProviderError | null = null

    while (true) {
      if (signal?.aborted) {
        await this.stores.ingestionRun.transition(runId, 'FAILED', 'INGESTION_CANCELLED')
        await this.writeAudit(
          this.auditEvent(base, 'CANCELLED', 'provider', attempt, {
            terminalReason: 'CANCELLED',
            errorCode: 'INGESTION_CANCELLED',
            adapterCalled: false,
            rawPayloadStored: false,
            observationsWritten: 0,
            reusedObservationIds: [],
          }),
          counters,
          signal,
        )
        return this.failedResult(runId, request, startedAtMs, counters, 'INGESTION_CANCELLED', attempt)
      }

      if (this.deadlineExceeded(startedAtMs)) {
        await this.stores.ingestionRun.transition(runId, 'FAILED', 'INGESTION_TIMEOUT')
        await this.writeAudit(
          this.auditEvent(base, 'FAILED', 'provider', attempt, {
            terminalReason: 'GLOBAL_DEADLINE_EXCEEDED',
            errorCode: 'INGESTION_TIMEOUT',
            adapterCalled: false,
            rawPayloadStored: false,
            observationsWritten: 0,
            reusedObservationIds: [],
          }),
          counters,
          signal,
        )
        return this.failedResult(runId, request, startedAtMs, counters, 'INGESTION_TIMEOUT', attempt)
      }

      const attemptStartedAt = this.config.clock.nowMs()
      const attemptAuditOk = await this.writeAudit(
        this.auditEvent(base, 'ATTEMPT_STARTED', 'provider', attempt, {
          adapterCalled: false,
          rawPayloadStored: false,
          observationsWritten: 0,
          reusedObservationIds: [],
        }),
        counters,
        signal,
      )
      if (!attemptAuditOk) {
        await this.stores.ingestionRun.transition(runId, 'FAILED', 'AUDIT_WRITE_FAILED')
        return this.failedResult(runId, request, startedAtMs, counters, 'AUDIT_WRITE_FAILED', attempt)
      }

      let result: ProviderIngestionResult
      try {
        const execContext: ProviderExecutionContext = { requestId, signal }
        result = await this.adapter.fetch(
          {
            providerPlayerId: request.providerPlayerId,
            capabilities: request.capabilities,
          },
          execContext,
        )

        if (result.status === 'COMPLETED' || result.status === 'PARTIAL') {
          return await this.handleSuccess(request, base, runId, result, attempt, startedAtMs, counters, signal)
        }

        throw new ProviderError('INVALID_RESPONSE', result.error ?? 'Provider returned failed status', true)
      } catch (err) {
        const durationMs = this.config.clock.nowMs() - attemptStartedAt
        const providerErr = isProviderError(err)
          ? err
          : new ProviderError('INTERNAL_ERROR', err instanceof Error ? err.message : String(err))

        lastError = providerErr
        const decision = evaluateRetry(providerErr, attempt, this.config.providerRetryPolicy, {
          signal,
          nowMs: this.config.clock.nowMs(),
          random: () => 0.5,
        })

        if (!decision.shouldRetry) {
          await this.writeAudit(
            this.auditEvent(base, 'FAILED', 'provider', attempt, {
              terminalReason: 'FAILURE',
              errorCode: providerErr.code,
              durationMs,
              adapterCalled: true,
              rawPayloadStored: false,
              observationsWritten: 0,
              reusedObservationIds: [],
            }),
            counters,
            signal,
          )
          await this.stores.ingestionRun.transition(runId, 'FAILED', providerErr.message)
          return this.failedResult(runId, request, startedAtMs, counters, providerErr.code, attempt, durationMs)
        }

        await this.writeAudit(
          this.auditEvent(base, 'RETRY', 'provider', attempt, {
            errorCode: providerErr.code,
            durationMs,
            adapterCalled: true,
            rawPayloadStored: false,
            observationsWritten: 0,
            reusedObservationIds: [],
          }),
          counters,
          signal,
        )

        counters.providerRetry++
        try {
          await sleep(decision.delayMs, signal)
        } catch {
          if (signal?.aborted) {
            await this.stores.ingestionRun.transition(runId, 'FAILED', 'INGESTION_CANCELLED')
            await this.writeAudit(
              this.auditEvent(base, 'CANCELLED', 'provider', attempt, {
                terminalReason: 'CANCELLED',
                errorCode: 'INGESTION_CANCELLED',
                adapterCalled: true,
                rawPayloadStored: false,
                observationsWritten: 0,
                reusedObservationIds: [],
              }),
              counters,
              signal,
            )
            return this.failedResult(runId, request, startedAtMs, counters, 'INGESTION_CANCELLED', attempt)
          }
          throw lastError ?? err
        }
        attempt++
      }
    }
  }

  private async handleSuccess(
    request: IngestionRequest,
    base: AuditEventBase,
    runId: string,
    result: ProviderIngestionResult,
    attempt: number,
    startedAtMs: number,
    counters: RetryCounters,
    signal?: AbortSignal,
  ): Promise<IngestionResult> {
    const durationMs = this.config.clock.nowMs() - startedAtMs

    const succeededAuditOk = await this.writeAudit(
      this.auditEvent(base, 'SUCCEEDED', 'provider', attempt, {
        durationMs,
        adapterCalled: true,
        rawPayloadStored: false,
        observationsWritten: 0,
        reusedObservationIds: [],
      }),
      counters,
      signal,
    )
    if (!succeededAuditOk) {
      await this.stores.ingestionRun.transition(runId, 'FAILED', 'AUDIT_WRITE_FAILED')
      return this.failedResult(runId, request, startedAtMs, counters, 'AUDIT_WRITE_FAILED', attempt)
    }

    let rawEntry: RawPayloadEntry
    let writtenObservations: ObservationRecord[]
    try {
      rawEntry = await this.saveRawPayload(request, runId, result, counters, signal)
      writtenObservations = await this.saveObservations(request, runId, result, counters, signal)
    } catch (err) {
      const providerErr = isProviderError(err)
        ? err
        : new ProviderError('STORAGE_ERROR', err instanceof Error ? err.message : String(err), true)
      await this.writeAudit(
        this.auditEvent(base, 'FAILED', 'storage', attempt, {
          terminalReason: 'STORAGE_WRITE_FAILED',
          errorCode: providerErr.code,
          durationMs,
          adapterCalled: true,
          rawPayloadStored: false,
          observationsWritten: 0,
          reusedObservationIds: [],
        }),
        counters,
        signal,
      )
      await this.stores.ingestionRun.transition(runId, 'FAILED', providerErr.message)
      return this.failedResult(runId, request, startedAtMs, counters, providerErr.code, attempt)
    }

    await this.stores.ingestionRun.transition(runId, 'RAW_STORED')
    await this.stores.ingestionRun.transition(runId, 'NORMALIZED')
    await this.stores.ingestionRun.transition(runId, result.status)

    const observationsWritten = writtenObservations.length
    const completedAuditOk = await this.writeAudit(
      this.auditEvent(base, 'COMPLETED', 'provider', attempt, {
        terminalReason: 'SUCCESS',
        durationMs,
        adapterCalled: true,
        rawPayloadStored: true,
        observationsWritten,
        reusedObservationIds: [],
        metadata: { rawPayloadRef: `raw://${rawEntry.id}` },
      }),
      counters,
      signal,
    )

    return {
      runId,
      status: result.status,
      observations: writtenObservations,
      quarantined: result.quarantined,
      attempts: attempt,
      totalDurationMs: durationMs,
      completionReason: completedAuditOk ? 'SUCCESS' : 'AUDIT_WRITE_FAILED',
      adapterCalled: true,
      rawPayloadStored: true,
      observationsWritten,
      reusedObservationIds: [],
      providerRetryCount: counters.providerRetry,
      storageRetryCount: counters.storageRetry,
      auditRetryCount: counters.auditRetry,
    }
  }

  private async saveRawPayload(
    request: IngestionRequest,
    runId: string,
    result: ProviderIngestionResult,
    counters: RetryCounters,
    signal?: AbortSignal,
  ): Promise<RawPayloadEntry> {
    const entry: Omit<RawPayloadEntry, 'id' | 'checksum' | 'receivedAt'> = {
      provider: request.provider,
      externalId: request.providerPlayerId,
      externalType: 'player',
      payload: {
        ingestionRunId: runId,
        resultStatus: result.status,
        observationCount: result.observations.length,
        quarantinedCount: result.quarantined.length,
        rawPayloadRefs: result.observations.map((o) => o.rawPayloadRef),
        startedAt: result.startedAt,
        completedAt: result.completedAt,
        unsupportedCapabilities: result.unsupportedCapabilities ?? [],
      },
    }

    return this.withStorageRetry(
      () => this.stores.rawPayload.save(entry),
      counters,
      signal,
      'RAW_PAYLOAD',
    )
  }

  private async saveObservations(
    request: IngestionRequest,
    runId: string,
    result: ProviderIngestionResult,
    counters: RetryCounters,
    signal?: AbortSignal,
  ): Promise<ObservationRecord[]> {
    const observations: ObservationRecord[] = result.observations.map((o) => ({
      id: '',
      ingestionRunId: runId,
      canonicalPlayerId: o.canonicalPlayerId,
      provider: o.provider,
      providerPlayerId: o.providerPlayerId,
      canonicalField: o.canonicalField,
      value: o.value,
      valueType: o.valueType,
      status: o.status,
      confidence: o.confidence,
      rawPayloadRef: o.rawPayloadRef,
      normalizationVersion: o.normalizationVersion,
      fetchedAt: o.fetchedAt,
      observedAt: o.observedAt,
      metadata: o.metadata as Record<string, unknown> | undefined,
    }))

    return this.withStorageRetry(async () => {
      const ids = await this.stores.observation.saveMany(observations)
      for (let i = 0; i < observations.length; i++) {
        observations[i] = { ...observations[i], id: ids[i] }
      }
      for (const quarantined of result.quarantined) {
        const q = quarantined as unknown as Record<string, unknown>
        await this.stores.observation.saveQuarantined({
          id: typeof q.observationId === 'string' ? q.observationId : '',
          ingestionRunId: runId,
          provider: request.provider,
          providerPlayerId: request.providerPlayerId,
          reason: typeof q.reason === 'string' ? q.reason : 'UNKNOWN',
          fetchedAt: typeof q.fetchedAt === 'string' ? q.fetchedAt : this.config.clock.nowISO(),
        })
      }
      return observations
    }, counters, signal, 'OBSERVATION')
  }

  private async withStorageRetry<T>(
    operation: () => Promise<T>,
    counters: RetryCounters,
    signal: AbortSignal | undefined,
    what: string,
  ): Promise<T> {
    let lastError: unknown
    for (let attempt = 1; attempt <= this.storageRetryPolicy.maxAttempts; attempt++) {
      try {
        return await operation()
      } catch (err) {
        lastError = err
        counters.storageRetry++
        const providerErr = new ProviderError(
          'STORAGE_ERROR',
          `[${what}] ${err instanceof Error ? err.message : String(err)}`,
          true,
        )
        const decision = evaluateRetry(providerErr, attempt, this.storageRetryPolicy, { signal })
        if (!decision.shouldRetry) break
        await sleep(decision.delayMs, signal)
      }
    }
    throw new ProviderError(
      'STORAGE_ERROR',
      `[${what}] failed after ${this.storageRetryPolicy.maxAttempts} attempts: ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`,
    )
  }

  /**
   * Writes one audit event through the audit store, retrying per the audit
   * policy. Failures are reported to the auditFailureSink (never written back
   * to the audit store itself, avoiding recursion) and surfaced to the caller
   * via the returned boolean.
   */
  private async writeAudit(
    event: NewIngestionAuditEvent,
    counters: RetryCounters,
    signal?: AbortSignal,
  ): Promise<boolean> {
    let lastError: unknown
    for (let attempt = 1; attempt <= this.auditRetryPolicy.maxAttempts; attempt++) {
      try {
        await this.config.auditLogger.log(event)
        return true
      } catch (err) {
        lastError = err
        counters.auditRetry++
        const providerErr = new ProviderError(
          'AUDIT_WRITE_FAILED',
          err instanceof Error ? err.message : String(err),
          true,
        )
        const decision = evaluateRetry(providerErr, attempt, this.auditRetryPolicy, { signal })
        if (!decision.shouldRetry) break
        await sleep(decision.delayMs, signal)
      }
    }

    try {
      await this.config.auditFailureSink?.(event, lastError)
    } catch {
      // The sink itself must never be able to break the run.
    }
    return false
  }

  private auditEvent(
    base: AuditEventBase,
    eventType: IngestionAuditEventType,
    attemptDomain: AuditAttemptDomain,
    attemptNumber: number,
    extra: Partial<NewIngestionAuditEvent>,
  ): NewIngestionAuditEvent {
    return { ...base, eventType, attemptDomain, attemptNumber, ...extra }
  }

  private deadlineExceeded(startedAtMs: number): boolean {
    if (this.config.deadlineMs === undefined) return false
    return this.config.clock.nowMs() - startedAtMs > this.config.deadlineMs
  }

  private async checkFieldFreshness(
    request: IngestionRequest,
    nowMs: number,
  ): Promise<FieldFreshness[]> {
    const statuses: FieldFreshness[] = []
    for (const field of request.fields) {
      const obs = await this.stores.observation.getLatestByField(
        request.canonicalPlayerId,
        field,
        request.provider,
      )
      statuses.push({ status: checkFreshness(obs, field, this.config.freshnessPolicy, nowMs).status, observation: obs })
    }
    return statuses
  }

  private failedResult(
    runId: string,
    request: IngestionRequest,
    startedAtMs: number,
    counters: RetryCounters,
    errorCode: string,
    attempts = 1,
    durationMs?: number,
  ): IngestionResult {
    return {
      runId,
      status: 'FAILED',
      observations: [],
      quarantined: [],
      attempts,
      totalDurationMs: durationMs ?? this.config.clock.nowMs() - startedAtMs,
      errorCode,
      adapterCalled: false,
      rawPayloadStored: false,
      observationsWritten: 0,
      reusedObservationIds: [],
      providerRetryCount: counters.providerRetry,
      storageRetryCount: counters.storageRetry,
      auditRetryCount: counters.auditRetry,
    }
  }
}

interface AuditEventBase {
  runId: string
  provider: ProviderName
  providerPlayerId: string
  canonicalPlayerId: string
  correlationId: string
}
