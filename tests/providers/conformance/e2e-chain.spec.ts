import { test, expect } from '@playwright/test'
import { readFileSync, readdirSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { SofascoreAdapter } from '@/lib/providers/adapters/sofascore/sofascore-adapter'
import { guardStatisticsPayload } from '@/lib/providers/adapters/sofascore/sofascore-guards'
import { extractProfileFromRegistry, extractStatistics, buildStatisticsObservations } from '@/lib/providers/adapters/sofascore/sofascore-extractor'
import { normalizeHeight, normalizeWeight } from '@/lib/providers/normalization/unit-normalizer'
import { normalizePosition } from '@/lib/providers/normalization/position-normalizer'
import { normalizeFoot, normalizeText } from '@/lib/providers/normalization/text-normalizer'
import { observationsToPlayerDataJson } from '@/lib/providers/adapters/sofascore/compatibility-projection'
import type { ProviderObservation } from '@/lib/providers/core/observation'
import { IngestionService } from '@/lib/providers/ingestion/ingestion-service'
import { IngestionAuditLogger } from '@/lib/providers/ingestion/ingestion-audit'
import { SystemClock } from '@/lib/providers/ingestion/clock'
import {
  PROVIDER_FETCH_RETRY_POLICY,
  STORAGE_RETRY_POLICY,
  AUDIT_RETRY_POLICY,
} from '@/lib/providers/ingestion/retry-policy'
import { DEFAULT_FRESHNESS_POLICY } from '@/lib/providers/ingestion/freshness-policy'
import { createStores } from '@/lib/providers/storage/config'
import type { CanonicalPlayerField, ProviderCapability } from '@/types/provider'
import { writeEvidenceJson, sha256, resolveEvidenceOutput } from './evidence'

const PLAYER_ID = '824509'

interface NormOutcome {
  status: string
  value: unknown
  rawValue: unknown
  normalizationVersion: string
  issues: Array<{ code: string; message: string; rawValue: unknown }>
}

function normalizeForField(field: CanonicalPlayerField, rawValue: unknown): NormOutcome {
  switch (field) {
    case 'height':
      return normalizeHeight(rawValue) as unknown as NormOutcome
    case 'weight':
      return normalizeWeight(rawValue) as unknown as NormOutcome
    case 'foot':
      return normalizeFoot(rawValue) as unknown as NormOutcome
    case 'position':
      return normalizePosition(rawValue) as unknown as NormOutcome
    default:
      return normalizeText(rawValue) as unknown as NormOutcome
  }
}

function findLatestStatistics(playerId: string): { path: string; parsed: unknown } | null {
  const dir = join(process.cwd(), '.scraped', playerId)
  if (!existsSync(dir)) return null
  const files = readdirSync(dir).filter((f) => f.startsWith('statistics-') && f.endsWith('.json')).sort()
  if (files.length === 0) return null
  const latest = join(dir, files[files.length - 1])
  return { path: latest, parsed: JSON.parse(readFileSync(latest, 'utf-8')) as unknown }
}

function analyzeStatisticsShape(payload: unknown): {
  kind: string
  length?: number
  keys?: string[]
  firstRowKeys?: string[]
  matchesDto: boolean
} {
  if (!payload || typeof payload !== 'object') return { kind: 'invalid', matchesDto: false }
  const statistics = (payload as Record<string, unknown>).statistics
  if (Array.isArray(statistics)) {
    const first = statistics[0]
    return {
      kind: 'array',
      length: statistics.length,
      firstRowKeys: first && typeof first === 'object' ? Object.keys(first as Record<string, unknown>) : [],
      matchesDto: true,
    }
  }
  if (statistics && typeof statistics === 'object') {
    return { kind: 'object', keys: Object.keys(statistics as Record<string, unknown>), matchesDto: false }
  }
  return { kind: 'missing', matchesDto: false }
}

test.describe('S8.7 real Sofascore snapshot e2e chain', () => {
  test('produces the 9-file evidence chain from a real snapshot', async () => {
    const evidenceDir = resolveEvidenceOutput({ mode: 'runtime', checkpoint: 's8.7' })
    rmSync(join(evidenceDir, 'storage'), { recursive: true, force: true })

    // ── Step 1: raw snapshot ────────────────────────────────────────────────
    const stats = findLatestStatistics(PLAYER_ID)
    expect(stats, `.scraped/${PLAYER_ID} statistics snapshot must exist`).toBeTruthy()
    const rawPayload = stats!.parsed
    writeEvidenceJson(evidenceDir, 'raw-payload.json', {
      chainStage: 'raw-snapshot',
      sourcePath: stats!.path,
      sha256: sha256(JSON.stringify(rawPayload)),
      payload: rawPayload,
    })

    // ── Step 2: validated DTO ───────────────────────────────────────────────
    let guardError: unknown = null
    try {
      guardStatisticsPayload(rawPayload)
    } catch (err) {
      guardError = err
    }
    expect(guardError, 'guardStatisticsPayload must accept the real statistics payload').toBeNull()

    const shape = analyzeStatisticsShape(rawPayload)
    expect(shape.matchesDto).toBe(true)
    writeEvidenceJson(evidenceDir, 'validated-dto.json', {
      chainStage: 'validated-dto',
      dtoType: 'ScrapedStatisticsPayload',
      guard: 'guardStatisticsPayload',
      validationPassed: guardError === null,
      shape,
      correction: {
        id: 'S8.7.1',
        status: 'RESOLVED',
        summary:
          'ScrapedStatisticsPayload was corrected from an object shape {total, average} to the canonical team-row list ScrapedStatisticsTeamRow[] matching all 4 real scraped snapshots. No legacy union kept: no real snapshot uses the object shape.',
      },
    })

    // ── Step 3: extracted fields ────────────────────────────────────────────
    const profile = extractProfileFromRegistry(PLAYER_ID)
    const statsExtraction = extractStatistics(PLAYER_ID)
    expect(statsExtraction, 'extractStatistics must extract the real list-shaped payload').not.toBeNull()
    expect(statsExtraction!.rowCount).toBeGreaterThanOrEqual(1)

    const statsObservations = buildStatisticsObservations(statsExtraction!, {
      runId: `stats-${PLAYER_ID}`,
      canonicalPlayerId: profile.playerInfo.internalId,
      providerPlayerId: PLAYER_ID,
      fetchedAt: new Date().toISOString(),
    })

    writeEvidenceJson(evidenceDir, 'extracted-fields.json', {
      chainStage: 'extracted-fields',
      player: {
        sofascoreId: PLAYER_ID,
        internalId: profile.playerInfo.internalId,
        name: profile.playerInfo.name,
      },
      fields: profile.fields.map((f) => ({
        sofastKey: f.sofastKey,
        canonicalField: f.canonicalField,
        rawValue: f.rawValue,
        present: f.rawValue !== undefined && f.rawValue !== null,
      })),
      statisticsExtraction: {
        status: statsExtraction === null ? 'NULL' : 'EXTRACTED',
        rowCount: statsExtraction?.rowCount ?? 0,
        rows: statsExtraction?.rows.map((r) => ({
          teamId: r.team.id,
          teamName: r.team.name,
          appearances: r.appearances,
          goals: r.goals,
          debutTimestamp: r.debutTimestamp,
        })),
        observationsEmitted: statsObservations.length,
        observations: statsObservations.map((o) => ({
          canonicalField: o.canonicalField,
          value: o.value,
          valueType: o.valueType,
          rawPayloadRef: o.rawPayloadRef,
        })),
      },
    })

    writeEvidenceJson(evidenceDir, 'dto-correction-before-after.json', {
      chainStage: 'dto-correction-before-after',
      correction: 'S8.7.1',
      before: {
        dtoShape: 'object {total, average}',
        guardClassification: 'structural-only typeof check',
        statisticsExtractionStatus: 'NULL',
        statisticsRowCount: null,
        observationsEmitted: 0,
      },
      after: {
        dtoShape: 'ScrapedStatisticsTeamRow[]',
        guardClassification: 'structural per-row validation',
        statisticsExtractionStatus: 'EXTRACTED',
        statisticsRowCount: statsExtraction!.rowCount,
        observationsEmitted: statsObservations.length,
      },
      finding_resolved: 'DTO_SHAPE_MISMATCH resolved by S8.7.1',
    })

    // ── Step 4: normalization results ───────────────────────────────────────
    const normalizationResults = profile.fields
      .filter((f) => f.rawValue !== undefined && f.rawValue !== null)
      .map((f) => {
        const r = normalizeForField(f.canonicalField as CanonicalPlayerField, f.rawValue)
        return { field: f.canonicalField, rawValue: f.rawValue, status: r.status, value: r.value, issues: r.issues }
      })

    writeEvidenceJson(evidenceDir, 'normalization-results.json', {
      chainStage: 'normalization-results',
      normalizationVersion: '1.0',
      results: normalizationResults,
    })

    // ── Step 5: observations through the real IngestionService ─────────────
    const storageBase = join(evidenceDir, 'storage')
    const stores = createStores({ mode: 'filesystem', filesystem: { basePath: storageBase } })
    const service = new IngestionService(new SofascoreAdapter(), stores, {
      providerRetryPolicy: PROVIDER_FETCH_RETRY_POLICY,
      storageRetryPolicy: STORAGE_RETRY_POLICY,
      auditRetryPolicy: AUDIT_RETRY_POLICY,
      freshnessPolicy: DEFAULT_FRESHNESS_POLICY,
      clock: new SystemClock(),
      auditLogger: new IngestionAuditLogger(stores.audit),
    })

    const ingestionResult = await service.ingest({
      provider: 'sofascore',
      providerPlayerId: PLAYER_ID,
      canonicalPlayerId: profile.playerInfo.internalId,
      capabilities: new Set<ProviderCapability>(['PROFILE']),
      fields: [] as CanonicalPlayerField[],
    })

    expect(ingestionResult.status).toBe('COMPLETED')
    expect(ingestionResult.observations.length).toBeGreaterThanOrEqual(6)
    expect(ingestionResult.rawPayloadStored).toBe(true)

    writeEvidenceJson(evidenceDir, 'observations.json', {
      chainStage: 'observations',
      runId: ingestionResult.runId,
      count: ingestionResult.observations.length,
      observations: ingestionResult.observations,
    })

    // ── Step 6: storage lineage ─────────────────────────────────────────────
    const runEvents = await stores.ingestionRun.getEvents(ingestionResult.runId)
    const run = await stores.ingestionRun.get(ingestionResult.runId)
    const rawEntries = await stores.rawPayload.findByProvider('sofascore', PLAYER_ID)
    const audit = await stores.audit.getByRunId(ingestionResult.runId)
    const quarantined = await stores.observation.getQuarantinedByRunId(ingestionResult.runId)

    writeEvidenceJson(evidenceDir, 'storage-lineage.json', {
      chainStage: 'storage-lineage',
      storageMode: 'filesystem',
      basePath: storageBase,
      run: run ? { status: run.status, startedAt: run.startedAt, completedAt: run.completedAt } : null,
      runEvents: runEvents.map((e) => ({
        previousStatus: e.previousStatus,
        nextStatus: e.nextStatus,
        timestamp: e.timestamp,
        reason: e.reason,
        attempt: e.attempt,
      })),
      rawPayload: rawEntries.map((e) => ({
        id: e.id,
        checksum: e.checksum,
        externalId: e.externalId,
        payload: e.payload,
        receivedAt: e.receivedAt,
      })),
      audit: audit.map((e) => ({
        eventType: e.eventType,
        attemptDomain: e.attemptDomain,
        attemptNumber: e.attemptNumber,
        errorCode: e.errorCode,
        terminalReason: e.terminalReason,
        adapterCalled: e.adapterCalled,
        rawPayloadStored: e.rawPayloadStored,
        observationsWritten: e.observationsWritten,
        reusedObservationIds: e.reusedObservationIds,
        createdAt: e.createdAt,
      })),
      quarantinedCount: quarantined.length,
    })

    // ── Step 7: ingestion run ───────────────────────────────────────────────
    writeEvidenceJson(evidenceDir, 'ingestion-run.json', {
      chainStage: 'ingestion-run',
      runId: ingestionResult.runId,
      status: ingestionResult.status,
      attempts: ingestionResult.attempts,
      totalDurationMs: ingestionResult.totalDurationMs,
      completionReason: ingestionResult.completionReason,
      adapterCalled: ingestionResult.adapterCalled,
      rawPayloadStored: ingestionResult.rawPayloadStored,
      observationsWritten: ingestionResult.observationsWritten,
      providerRetryCount: ingestionResult.providerRetryCount,
      storageRetryCount: ingestionResult.storageRetryCount,
      auditRetryCount: ingestionResult.auditRetryCount,
      observationCount: ingestionResult.observations.length,
    })

    // ── Step 8: compatibility projection ────────────────────────────────────
    const projection = observationsToPlayerDataJson(
      ingestionResult.observations as unknown as ProviderObservation<unknown>[],
    )
    expect(projection.height).toBe(196)
    expect(projection.weight).toBe(90)
    expect(projection.position).toBe('GK')
    expect(projection.foot).toBe('left')
    expect(projection.citizenship).toEqual(['Italy'])

    writeEvidenceJson(evidenceDir, 'compatibility-projection.json', {
      chainStage: 'compatibility-projection',
      projection,
      notes: {
        mappedFields: Object.keys(projection),
        birthDateMapped: projection.birthDate !== undefined,
      },
    })

    // ── Step 9: evidence manifest ───────────────────────────────────────────
    const chain = [
      'raw-snapshot',
      'validated-dto',
      'extracted-fields',
      'dto-correction-before-after',
      'normalization-results',
      'observations',
      'storage-lineage',
      'ingestion-run',
      'compatibility-projection',
    ]
    const fileNames = [
      'raw-payload.json',
      'validated-dto.json',
      'extracted-fields.json',
      'dto-correction-before-after.json',
      'normalization-results.json',
      'observations.json',
      'storage-lineage.json',
      'ingestion-run.json',
      'compatibility-projection.json',
    ]

    const files = fileNames.map((name, i) => {
      const content = readFileSync(join(evidenceDir, name), 'utf-8')
      return { name, chainStage: chain[i], sha256: sha256(content), sizeBytes: content.length }
    })

    const manifestBody = {
      suite: 'S8.7',
      phase: 'real Sofascore snapshot e2e chain (after S8.7.1 DTO shape correction)',
      player: { sofascoreId: PLAYER_ID, internalId: '31826', name: 'Gianluigi Donnarumma' },
      generatedAt: new Date().toISOString(),
      chain,
      files,
      corrections: [
        {
          code: 'DTO_SHAPE_MISMATCH',
          status: 'RESOLVED_BY_S8_7_1',
          summary:
            'ScrapedStatisticsPayload corrected to ScrapedStatisticsTeamRow[] matching all 4 real snapshots; extractStatistics now EXTRACTED; before/after documented in dto-correction-before-after.json',
        },
      ],
      verdict: 'PASS',
    }

    const writtenPath = join(evidenceDir, 'evidence-manifest.json')
    writeEvidenceJson(evidenceDir, 'evidence-manifest.json', manifestBody)
    const writtenBytes = readFileSync(writtenPath, 'utf-8')
    const selfSha256 = sha256(writtenBytes)

    writeEvidenceJson(evidenceDir, 'evidence-manifest.json', {
      ...manifestBody,
      files: [...files, { name: 'evidence-manifest.json', chainStage: 'evidence-manifest', sha256: selfSha256, sizeBytes: writtenBytes.length }],
      selfSha256,
      selfReferenceNote:
        'selfSha256 is the sha256 of this manifest as written WITHOUT the selfSha256 key and WITHOUT its own files entry',
    })

    const finalManifest = JSON.parse(readFileSync(writtenPath, 'utf-8')) as Record<string, unknown>
    expect(typeof finalManifest.selfSha256).toBe('string')
    expect((finalManifest.files as unknown[]).length).toBe(10)
    expect(existsSync(join(evidenceDir, 'evidence-manifest.json'))).toBe(true)

    for (const name of fileNames) {
      expect(existsSync(join(evidenceDir, name)), `${name} must exist`).toBe(true)
    }
  })
})
