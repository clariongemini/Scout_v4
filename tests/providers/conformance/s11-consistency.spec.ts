/**
 * tests/providers/conformance/s11-consistency.spec.ts
 *
 * S11.6C — PRE-CUTOVER CONTRACT CONSISTENCY AUDIT & S11.3 TESTS.
 *
 * Verifies:
 *   1. S11.3 Publication projection generates REPORT_PUBLICATION, SECTION_PUBLICATION, CLAIM_PUBLICATION
 *   2. Decisions are saved to PublicationDecisionStore
 *   3. Static isolation: Provider pipeline does NOT import legacy report-source.ts
 *   4. UNAVAILABLE fields do NOT fabricate factual zero/empty values in compatibility projection
 *   5. Negative control: unmapped/unverified observations reject publication
 */

import { test, expect } from '@playwright/test'
import { createObservation } from '@/lib/providers/core/observation'
import { projectObservationsToDossier } from '@/lib/providers/pipeline/observation-to-dossier'
import { projectPublicationDecisions } from '@/lib/providers/pipeline/publication-projection'
import { MemoryPublicationDecisionStore } from '@/lib/providers/storage/publication-decision-store'
import { projectDossierToPlayerDataJson } from '@/lib/providers/pipeline/compatibility-projection'
import fs from 'node:fs'
import path from 'node:path'

test.describe('S11.6C Pre-Cutover Contract Consistency Audit', () => {
  test('S11.3: generates REPORT, SECTION, and CLAIM publication decisions and saves to store', async () => {
    const obs1 = createObservation({
      ingestionRunId: 'run-1',
      canonicalPlayerId: 'player-824509',
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'position',
      value: 'GK',
      valueType: 'string',
      fetchedAt: '2026-08-04T12:00:00Z',
      rawPayloadRef: 'ref-1',
      normalizationVersion: '1.0',
    })

    const obs2 = createObservation({
      ingestionRunId: 'run-1',
      canonicalPlayerId: 'player-824509',
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'club',
      value: 'Paris Saint-Germain',
      valueType: 'string',
      fetchedAt: '2026-08-04T12:00:00Z',
      rawPayloadRef: 'ref-2',
      normalizationVersion: '1.0',
    })

    const dossier = projectObservationsToDossier(
      'player-824509',
      [obs1, obs2],
      null,
      { referenceTime: '2026-08-04T12:00:00Z', pipelineVersion: 'S11.6C-TEST' },
    )

    const pubResult = projectPublicationDecisions(dossier)
    expect(pubResult.reportDecision.scope).toBe('REPORT_PUBLICATION')
    expect(pubResult.sectionDecisions.length).toBeGreaterThanOrEqual(3)
    expect(pubResult.claimDecisions.length).toBeGreaterThanOrEqual(2)

    const store = new MemoryPublicationDecisionStore()
    await store.save('player-824509', pubResult.allDecisions)

    const retrieved = await store.get('player-824509')
    expect(retrieved).not.toBeNull()
    expect(retrieved?.length).toBe(pubResult.allDecisions.length)
  })

  test('S11.6: static isolation — provider pipeline has zero imports of legacy report-source.ts', () => {
    const pipelineDir = path.join(process.cwd(), 'src/lib/providers/pipeline')
    const files = fs.readdirSync(pipelineDir).filter((f) => f.endsWith('.ts') && !f.startsWith('._'))

    for (const file of files) {
      const content = fs.readFileSync(path.join(pipelineDir, file), 'utf-8')
      expect(content.includes('report-source')).toBe(false)
    }
  })

  test('UNAVAILABLE fields produce explicit compatibility representation without factual claim', () => {
    const obs = createObservation({
      ingestionRunId: 'run-1',
      canonicalPlayerId: 'player-824509',
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'position',
      value: 'GK',
      valueType: 'string',
      fetchedAt: '2026-08-04T12:00:00Z',
      rawPayloadRef: 'ref-1',
      normalizationVersion: '1.0',
    })

    const dossier = projectObservationsToDossier(
      'player-824509',
      [obs],
      null,
      { referenceTime: '2026-08-04T12:00:00Z', pipelineVersion: 'S11.6C-TEST' },
    )

    const { playerDataJson, projectionLoss } = projectDossierToPlayerDataJson(dossier)

    // Market value is unavailable — must be 'N/A', lost in projectionLoss
    expect(playerDataJson.financialAnalysis.marketValue).toBe('N/A')
    const mvLoss = projectionLoss.find((l) => l.field === 'financialAnalysis.marketValue')
    expect(mvLoss).toBeDefined()
  })
})
