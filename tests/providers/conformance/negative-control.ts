import type {
  ProviderAdapter,
  ProviderRequest,
  ProviderExecutionContext,
} from '@/lib/providers/core/provider'
import type { ProviderIngestionResult } from '@/lib/providers/core/ingestion-result'
import type { ProviderName, ProviderCapability } from '@/types/provider'
import type { ConformanceSubject } from './harness'

/**
 * Deliberately non-conforming adapter used as a negative control: the
 * conformance suite must DETECT every violation it produces.
 *
 * Violations:
 *  - B1  name 'badprovider' is not a declared ProviderName; capabilities empty
 *  - B2  unsupported capability request returns FAILED without unsupportedCapabilities
 *  - B4  DTO guard throws a plain Error instead of a typed ProviderError
 *  - B5  observations carry a non-canonical field and miss expected fields
 *  - B6  observations lack rawPayloadRef/normalizationVersion, carry a broken
 *        timestamp, a confidence outside [0,1] and a mismatched provider
 *  - B7  unknown-player fetch throws a plain Error instead of quarantining
 *  - B12 aborted fetch returns COMPLETED instead of INGESTION_CANCELLED
 */
class NonConformingAdapter implements ProviderAdapter {
  readonly name = 'badprovider' as unknown as ProviderName
  readonly capabilities = new Set() as unknown as ReadonlySet<ProviderCapability>

  async fetch(
    request: ProviderRequest,
    context: ProviderExecutionContext,
  ): Promise<ProviderIngestionResult> {
    const runId = context.requestId
    const now = new Date().toISOString()

    if (context.signal?.aborted) {
      return { runId, observations: [], quarantined: [], status: 'COMPLETED', startedAt: now, completedAt: now }
    }

    if (request.capabilities.size > 0) {
      return { runId, observations: [], quarantined: [], status: 'FAILED', startedAt: now, completedAt: now, error: 'not supported' }
    }

    if (request.providerPlayerId === 'unknown-999') {
      throw new Error('boom: unknown player')
    }

    return {
      runId,
      observations: [
        {
          observationId: 'not-a-uuid',
          ingestionRunId: runId,
          canonicalPlayerId: 'p1',
          provider: 'sofascore',
          providerPlayerId: request.providerPlayerId,
          canonicalField: 'not-a-real-field',
          value: 12,
          valueType: 'number',
          fetchedAt: 'not-a-date',
          confidence: 2.5,
          rawPayloadRef: '',
          normalizationVersion: '',
          status: 'VALID',
        },
      ],
      quarantined: [],
      status: 'COMPLETED',
      startedAt: now,
      completedAt: now,
    } as unknown as ProviderIngestionResult
  }
}

export const negativeControlSubject: ConformanceSubject = {
  name: 'NegativeControlAdapter',
  adapter: new NonConformingAdapter(),
  validPlayerId: 'known-1',
  unknownPlayerId: 'unknown-999',
  requestCapabilities: new Set(['PROFILE']),
  expectedFields: ['height'],
  unsupportedCapability: 'INJURY_HISTORY',
  retryableErrorCodes: ['NETWORK_ERROR'],
  dtoGuard: () => {
    throw new Error('plain error, not ProviderError')
  },
  rawPayloadFixture: { statistics: [] },
}
