import type { ProviderAdapter, ProviderRequest, ProviderExecutionContext } from '../../core/provider'
import type { ProviderIngestionResult } from '../../core/ingestion-result'
import { createObservation, createUnmappedObservation } from '../../core/observation'
import { SofascoreError } from './sofascore-errors'
import { SOFASCORE_CAPABILITIES } from './sofascore-capabilities'
import { extractProfileFromRegistry, validateScrapedDirectory } from './sofascore-extractor'
import { normalizeDate } from '../../normalization/date-normalizer'
import { normalizeHeight, normalizeWeight } from '../../normalization/unit-normalizer'
import { normalizePosition } from '../../normalization/position-normalizer'
import { normalizeText, normalizeFoot } from '../../normalization/text-normalizer'
import type { CanonicalPlayerField, ProviderCapability } from '@/types/provider'

const ADAPTER_NAME = 'sofascore' as const
const NORMALIZATION_VERSION = '1.0'

export class SofascoreAdapter implements ProviderAdapter {
  readonly name = ADAPTER_NAME
  readonly capabilities = SOFASCORE_CAPABILITIES

  async fetch(request: ProviderRequest, context: ProviderExecutionContext): Promise<ProviderIngestionResult> {
    if (context.signal?.aborted) {
      return failResult(context.requestId, 'INGESTION_CANCELLED', 'Ingestion was cancelled')
    }

    const startedAt = new Date().toISOString()
    const unsupported = getUnsupportedCapabilities(request.capabilities, this.capabilities)

    try {
      const extracted = extractProfileFromRegistry(request.providerPlayerId)
      validateScrapedDirectory(request.providerPlayerId)

      const observations = buildProfileObservations(
        extracted.fields,
        context.requestId,
        extracted.playerInfo.internalId,
        request.providerPlayerId,
        startedAt,
      )

      return {
        runId: context.requestId,
        observations,
        quarantined: [],
        status: 'COMPLETED',
        startedAt,
        completedAt: new Date().toISOString(),
        unsupportedCapabilities: unsupported.length > 0 ? unsupported : undefined,
      }
    } catch (err) {
      if (err instanceof SofascoreError) {
        const status = err.code === 'SOFASCORE_SNAPSHOT_MISSING' ? 'FAILED' as const : 'PARTIAL' as const

        // Missing identity mapping → quarantine
        if (err.code === 'SOFASCORE_SNAPSHOT_MISSING' && err.message.includes('not found in registry')) {
          return {
            runId: context.requestId,
            observations: [],
            quarantined: [
              createUnmappedObservation({
                ingestionRunId: context.requestId,
                provider: ADAPTER_NAME,
                providerPlayerId: request.providerPlayerId,
                fetchedAt: startedAt,
              }),
            ],
            status,
            startedAt,
            completedAt: new Date().toISOString(),
            error: err.message,
            unsupportedCapabilities: unsupported.length > 0 ? unsupported : undefined,
          }
        }

        return {
          runId: context.requestId,
          observations: [],
          quarantined: [],
          status,
          startedAt,
          completedAt: new Date().toISOString(),
          error: err.message,
          unsupportedCapabilities: unsupported.length > 0 ? unsupported : undefined,
        }
      }
      throw err
    }
  }
}

function buildProfileObservations(
  fields: Array<{ sofastKey: string; canonicalField: string; rawValue: unknown }>,
  runId: string,
  canonicalPlayerId: string,
  providerPlayerId: string,
  fetchedAt: string,
) {
  const observations: ReturnType<typeof createObservation>[] = []

  for (const field of fields) {
    const canonicalField = field.canonicalField as CanonicalPlayerField

    if (field.rawValue === undefined || field.rawValue === null) continue

    const result = normalizeField(canonicalField, field.rawValue)
    if (!result) continue

    const obs = createObservation({
      ingestionRunId: runId,
      canonicalPlayerId,
      provider: ADAPTER_NAME,
      providerPlayerId,
      canonicalField,
      value: result.value,
      valueType: result.valueType,
      fetchedAt,
      rawPayloadRef: `player/${providerPlayerId}`,
      normalizationVersion: NORMALIZATION_VERSION,
      confidence: 1.0,
      metadata: result.metadata,
    })
    observations.push(obs)
  }

  return observations
}

function normalizeField(
  canonicalField: CanonicalPlayerField,
  rawValue: unknown,
): { value: unknown; valueType: 'string' | 'number' | 'boolean'; metadata?: Record<string, unknown> } | null {
  switch (canonicalField) {
    case 'height': {
      const r = normalizeHeight(rawValue)
      if (r.status === 'NORMALIZED') return { value: r.value, valueType: 'number' }
      return null
    }
    case 'weight': {
      const r = normalizeWeight(rawValue)
      if (r.status === 'NORMALIZED') return { value: r.value, valueType: 'number' }
      return null
    }
    case 'foot': {
      const r = normalizeFoot(rawValue)
      if (r.status === 'NORMALIZED') return { value: r.value, valueType: 'string' }
      return null
    }
    case 'position': {
      const r = normalizePosition(rawValue)
      if (r.status === 'NORMALIZED') {
        const pos = r.value
        return {
          value: pos.code,
          valueType: 'string',
          metadata: { positionFamily: pos.family, positionSide: pos.side },
        }
      }
      if (r.status === 'UNMAPPED') {
        return { value: String(rawValue), valueType: 'string' }
      }
      return null
    }
    case 'dateOfBirth': {
      const r = normalizeDate(rawValue)
      if (r.status === 'NORMALIZED') return { value: r.value.date, valueType: 'string' }
      return null
    }
    case 'citizenship': {
      const r = normalizeText(rawValue)
      if (r.status === 'NORMALIZED') return { value: [r.value], valueType: 'string' }
      return null
    }
    case 'club': {
      const r = normalizeText(rawValue)
      if (r.status === 'NORMALIZED') return { value: r.value, valueType: 'string' }
      return null
    }
    default: {
      const r = normalizeText(String(rawValue))
      if (r.status === 'NORMALIZED') return { value: r.value, valueType: 'string' }
      return null
    }
  }
}

function failResult(runId: string, code: string, message: string): ProviderIngestionResult {
  const now = new Date().toISOString()
  return {
    runId,
    observations: [],
    quarantined: [],
    status: 'FAILED',
    startedAt: now,
    completedAt: now,
    error: `[${code}] ${message}`,
  }
}

function getUnsupportedCapabilities(
  requested: ReadonlySet<ProviderCapability>,
  available: ReadonlySet<ProviderCapability>,
): ProviderCapability[] {
  return [...requested].filter((cap) => !available.has(cap))
}
