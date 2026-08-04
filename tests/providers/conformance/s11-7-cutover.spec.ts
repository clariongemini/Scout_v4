/**
 * tests/providers/conformance/s11-7-cutover.spec.ts
 *
 * S11.7 — CANONICAL REPORT PIPELINE CUTOVER & ROLLBACK AUDIT SPEC.
 *
 * Verifies:
 *   1. runCanonicalCutover produces canonical PlayerDataJson when observations exist.
 *   2. Player allowlist filtering (CANONICAL_CUTOVER_PLAYER_ALLOWLIST) selectively applies cutover.
 *   3. Reversible Rollback: when disabled or allowlist misses, fallback to legacy path works cleanly.
 *   4. Stores publication decisions into PublicationDecisionStore during cutover.
 */

import { test, expect } from '@playwright/test'
import { runCanonicalCutover } from '@/lib/serialize-report'
import { MemoryObservationStore } from '@/lib/providers/storage/memory-observation-store'
import { createObservation } from '@/lib/providers/core/observation'
import { MemoryPublicationDecisionStore } from '@/lib/providers/storage/publication-decision-store'

test.describe('S11.7 Canonical Pipeline Cutover & Rollback', () => {
  const playerId = 'player-cutover-test-824509'
  let store: MemoryObservationStore
  let decisionStore: MemoryPublicationDecisionStore

  test.beforeEach(async () => {
    delete process.env.CANONICAL_CUTOVER_PLAYER_ALLOWLIST
    store = new MemoryObservationStore()
    decisionStore = new MemoryPublicationDecisionStore()

    // Seed test observations into MemoryObservationStore
    const obs1 = createObservation({
      ingestionRunId: 'run-cutover-1',
      canonicalPlayerId: playerId,
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'name',
      value: 'Gianluigi Donnarumma',
      valueType: 'string',
      fetchedAt: '2026-08-04T12:00:00Z',
      rawPayloadRef: 'ref-1',
      normalizationVersion: '1.0',
    })
    const obs2 = createObservation({
      ingestionRunId: 'run-cutover-1',
      canonicalPlayerId: playerId,
      provider: 'sofascore',
      providerPlayerId: '824509',
      canonicalField: 'position',
      value: 'GK',
      valueType: 'string',
      fetchedAt: '2026-08-04T12:00:00Z',
      rawPayloadRef: 'ref-2',
      normalizationVersion: '1.0',
    })

    await store.save({ ...obs1, id: obs1.observationId })
    await store.save({ ...obs2, id: obs2.observationId })
  })

  test('executes canonical cutover path and returns canonical PlayerDataJson', async () => {
    const result = await runCanonicalCutover(playerId, store, decisionStore)
    expect(result).not.toBeNull()
    expect(result?.playerId).toBe(playerId)
    expect(result?.name).toBe('Gianluigi Donnarumma')
    expect(result?.position).toBe('GK')

    // Verify publication decision was persisted
    const storedDecisions = await decisionStore.get(playerId)
    expect(storedDecisions).not.toBeNull()
    expect(storedDecisions!.length).toBeGreaterThan(0)
  })

  test('respects CANONICAL_CUTOVER_PLAYER_ALLOWLIST and falls back for non-allowed player', async () => {
    process.env.CANONICAL_CUTOVER_PLAYER_ALLOWLIST = '233114,999999'

    // Non-allowed player should return null (triggering legacy fallback)
    const result = await runCanonicalCutover(playerId, store, decisionStore)
    expect(result).toBeNull()

    // Allowed player should succeed
    process.env.CANONICAL_CUTOVER_PLAYER_ALLOWLIST = `233114,${playerId}`
    const allowedResult = await runCanonicalCutover(playerId, store, decisionStore)
    expect(allowedResult).not.toBeNull()
    expect(allowedResult?.name).toBe('Gianluigi Donnarumma')
  })

  test('returns null when no canonical observations exist in store (fallback trigger)', async () => {
    const missingPlayerId = 'player-non-existent-999999'
    const result = await runCanonicalCutover(missingPlayerId, store, decisionStore)
    expect(result).toBeNull()
  })

  test('enforces REPORT_PUBLICATION blockage in production mode', async () => {
    const envObj = process.env as Record<string, string | undefined>
    const prevNodeEnv = envObj.NODE_ENV
    try {
      envObj.NODE_ENV = 'production'

      // Create an empty store for a player with missing/unresolved identity
      const blockedStore = new MemoryObservationStore()
      const blockedPlayerId = 'player-blocked-identity-999'

      // Unresolved/empty observations lead to BLOCKED publication status
      const result = await runCanonicalCutover(blockedPlayerId, blockedStore, decisionStore)
      expect(result).toBeNull()
    } finally {
      envObj.NODE_ENV = prevNodeEnv
    }
  })

  test('enforces SECTION_PUBLICATION and CLAIM_PUBLICATION granularities in projection', async () => {
    const result = await runCanonicalCutover(playerId, store, decisionStore)
    expect(result).not.toBeNull()

    // Financial section missing evidence -> marketValue coerced to 'N/A' (Section limitation)
    expect(result?.financialAnalysis?.marketValue).toBe('N/A')
    expect(result?.contract?.wagePerYear).toBe('N/A')

    // xG/shotmap missing evidence -> empty array (Claim blocked)
    expect(result?.shotmap).toEqual([])
    expect(result?.heatmap).toEqual([])

    // Verify stored publication decisions contain REPORT, SECTION, and CLAIM scopes
    const storedDecisions = await decisionStore.get(playerId)
    expect(storedDecisions).not.toBeNull()
    const scopes = new Set(storedDecisions!.map((d) => d.scope))
    expect(scopes.has('REPORT_PUBLICATION')).toBe(true)
    expect(scopes.has('SECTION_PUBLICATION')).toBe(true)
    expect(scopes.has('CLAIM_PUBLICATION')).toBe(true)
  })
})
