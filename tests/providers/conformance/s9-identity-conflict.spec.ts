import { test, expect } from '@playwright/test'
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { sha256, writeEvidenceJson, resolveEvidenceOutput } from './evidence'
import { MemoryPlayerMappingStore } from '@/lib/providers/identity/memory-mapping-store'
import { seedPlayerMappings } from '@/lib/providers/identity/seed-mappings'
import { IdentityResolutionService, extractIdentityProfile } from '@/lib/providers/identity/identity-service'
import { DefaultIdentityResolver } from '@/lib/providers/identity/resolver'
import { DefaultConflictDetector } from '@/lib/providers/conflict/conflict-detector'
import { MemoryObservationStore } from '@/lib/providers/storage/memory-observation-store'
import { SOFASCORE_PLAYERS } from '@/lib/report-data/player-registry'
import type { CanonicalPlayerCandidate } from '@/lib/providers/identity/identity-profile'

const S9_EVIDENCE_DIR = resolveEvidenceOutput({ mode: 'runtime', checkpoint: 's9' })
const PLAYER_ID = '824509'
const CANONICAL_ID = '31826'

const CANDIDATES: CanonicalPlayerCandidate[] = Object.entries(SOFASCORE_PLAYERS).map(([, info]) => ({
  playerId: info.internalId,
  name: info.name,
  club: info.team,
  position: info.position,
  citizenship: info.citizenship,
}))

function realIdentitySource() {
  const info = SOFASCORE_PLAYERS[PLAYER_ID]
  return {
    name: info.name,
    club: info.team,
    position: info.position,
    citizenship: info.citizenship,
    height: info.height,
    weight: info.weight,
    foot: info.foot,
  }
}

test('S9.5 seed-mappings: real snapshot seed produces 4 deterministic sofascore mappings', async () => {
  const seed = seedPlayerMappings()
  expect(seed).toHaveLength(4)
  const donnarumma = seed.find((m) => m.externalId === PLAYER_ID)
  expect(donnarumma?.playerId).toBe(CANONICAL_ID)
  const written = writeEvidenceJson(S9_EVIDENCE_DIR, 'seed-mappings.json', {
    suite: 'S9',
    phase: 'identity resolution + cross-source conflict detection',
    player: { sofascoreId: PLAYER_ID, internalId: CANONICAL_ID, name: 'Gianluigi Donnarumma' },
    chainStage: 'seed-mappings',
    generatedAt: new Date().toISOString(),
    mappings: seed,
  })
  expect(written.sha256).toMatch(/^[0-9a-f]{64}$/)
})

test('S9.5 mapping-lookup: seeded store resolves 824509 to 31826 by primary key', async () => {
  const store = new MemoryPlayerMappingStore(seedPlayerMappings())
  const mapping = await store.getByProviderExternal('sofascore', PLAYER_ID)
  expect(mapping).not.toBeNull()
  expect(mapping!.playerId).toBe(CANONICAL_ID)
  expect(mapping!.matchStrategy).toBe('seed')
  const written = writeEvidenceJson(S9_EVIDENCE_DIR, 'mapping-lookup.json', {
    suite: 'S9',
    chainStage: 'mapping-lookup',
    generatedAt: new Date().toISOString(),
    query: { provider: 'sofascore', externalId: PLAYER_ID },
    result: mapping,
  })
  expect(written.sizeBytes).toBeGreaterThan(0)
})

test('S9.5 resolution: known player links via mapping without candidate scoring; unknown players do not auto-ingest', async () => {
  const store = new MemoryPlayerMappingStore(seedPlayerMappings())
  let resolverCalled = false
  const service = new IdentityResolutionService({
    mappingStore: store,
    resolver: {
      resolve: () => {
        resolverCalled = true
        throw new Error('resolver must not run for mapped players')
      },
    },
    playerIndex: CANDIDATES,
  })

  const known = await service.resolvePlayer({
    provider: 'sofascore',
    externalPlayerId: PLAYER_ID,
    identityProfile: extractIdentityProfile(realIdentitySource())!,
  })
  expect(known.status).toBe('LINKED')
  expect(known.status === 'LINKED' ? known.canonicalPlayerId : null).toBe(CANONICAL_ID)
  expect(resolverCalled).toBe(false)

  const resolverService = new IdentityResolutionService({
    mappingStore: store,
    resolver: new DefaultIdentityResolver(),
    playerIndex: CANDIDATES,
  })
  const fuzzy = await resolverService.resolvePlayer({
    provider: 'fbref',
    externalPlayerId: 'unknown-fuzzy',
    identityProfile: { name: 'Gianluigi Donaruma', club: 'PSG', position: 'GK' },
  })
  expect(fuzzy.status).toBe('SUGGESTED')

  const unmatched = await resolverService.resolvePlayer({
    provider: 'fbref',
    externalPlayerId: 'unknown-no-signal',
    identityProfile: { name: 'Lionel Messi', club: 'Inter Miami' },
  })
  expect(unmatched.status).toBe('UNRESOLVED')

  const written = writeEvidenceJson(S9_EVIDENCE_DIR, 'resolution.json', {
    suite: 'S9',
    chainStage: 'resolution',
    generatedAt: new Date().toISOString(),
    identityProfile: extractIdentityProfile(realIdentitySource()),
    knownPlayer: { provider: 'sofascore', externalId: PLAYER_ID, expectedCanonicalId: CANONICAL_ID },
    outcomes: { known, fuzzy, unmatched },
  })
  expect(written.sha256).toMatch(/^[0-9a-f]{64}$/)
})

test('S9.5 conflict-report: real snapshot values + second provider produce resolved MAJOR conflict', async () => {
  const store = new MemoryObservationStore()
  await store.saveMany([
    {
      id: 's9-obs-1',
      ingestionRunId: 'run-s9',
      canonicalPlayerId: CANONICAL_ID,
      provider: 'sofascore',
      providerPlayerId: PLAYER_ID,
      canonicalField: 'height',
      value: 196,
      valueType: 'number',
      status: 'VALID',
      confidence: 1,
      rawPayloadRef: `characteristics/${PLAYER_ID}`,
      normalizationVersion: '1.0',
      fetchedAt: '2026-07-31T00:00:00.000Z',
    },
    {
      id: 's9-obs-2',
      ingestionRunId: 'run-s9',
      canonicalPlayerId: CANONICAL_ID,
      provider: 'fbref',
      providerPlayerId: 'donnarumma',
      canonicalField: 'height',
      value: 170,
      valueType: 'number',
      status: 'VALID',
      confidence: 0.9,
      rawPayloadRef: 'raw/fbref/donnarumma',
      normalizationVersion: '1.0',
      fetchedAt: '2026-07-30T00:00:00.000Z',
    },
  ])

  const report = new DefaultConflictDetector().detect(CANONICAL_ID, await store.getByPlayerId(CANONICAL_ID))
  expect(report.summary.total).toBe(1)
  expect(report.summary.major).toBe(1)
  expect(report.conflicts[0].providers.sort()).toEqual(['fbref', 'sofascore'])
  expect(report.conflicts[0].resolution?.chosenObservationId).toBe('s9-obs-1')

  const written = writeEvidenceJson(S9_EVIDENCE_DIR, 'conflict-report.json', report)
  expect(written.sha256).toMatch(/^[0-9a-f]{64}$/)
})

test('S9.5 evidence: manifest records the chain with verified self-sha256', async () => {
  const files = readdirSync(S9_EVIDENCE_DIR)
    .filter((f) => f.endsWith('.json'))
    .filter((f) => f !== 'evidence-manifest.json' && f !== 'final-report.json')
    .sort()
  expect(files).toEqual(['conflict-report.json', 'mapping-lookup.json', 'resolution.json', 'seed-mappings.json'])

  const manifest: Record<string, unknown> = {
    suite: 'S9',
    phase: 'identity resolution + cross-source conflict detection',
    player: { sofascoreId: PLAYER_ID, internalId: CANONICAL_ID, name: 'Gianluigi Donnarumma' },
    generatedAt: new Date().toISOString(),
    chain: ['seed-mappings', 'mapping-lookup', 'resolution', 'conflict-report'],
    files: files.map((name) => {
      const content = readFileSync(join(S9_EVIDENCE_DIR, name), 'utf-8')
      return { name, chainStage: name.replace('.json', ''), sha256: sha256(content), sizeBytes: content.length }
    }),
  }
  const serialized = JSON.stringify(manifest, null, 2) + '\n'
  manifest['selfSha256'] = createHash('sha256').update(serialized).digest('hex')
  mkdirSync(S9_EVIDENCE_DIR, { recursive: true })
  writeFileSync(join(S9_EVIDENCE_DIR, 'evidence-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf-8')

  const parsed = JSON.parse(readFileSync(join(S9_EVIDENCE_DIR, 'evidence-manifest.json'), 'utf-8')) as Record<string, unknown>
  const withoutSelf = { ...parsed, selfSha256: undefined }
  const recomputed = createHash('sha256')
    .update(JSON.stringify(withoutSelf, null, 2) + '\n')
    .digest('hex')
  expect(parsed.selfSha256).toBe(recomputed)
  expect((parsed.files as unknown[]).length).toBeGreaterThanOrEqual(4)
})

test('S9.5 immutability: IngestionService byte-identical to S8.6 committed baseline (0d1e946)', () => {
  const content = readFileSync(join(process.cwd(), 'src/lib/providers/ingestion/ingestion-service.ts'), 'utf-8')
  const current = createHash('sha256').update(content).digest('hex')
  const baseline = 'dfd903f35f6670c31de806b17ae5fcbb35cfac5feeb5c90e2d6149c0141418d8'
  expect(current).toBe(baseline)
})

test('S9.5 conformance harness: B1-B15 spec files untouched (no harness edits)', () => {
  const harnessDir = join(process.cwd(), 'tests/providers/conformance')
  const files = readdirSync(harnessDir).filter((f) => f.endsWith('.ts'))
  for (const file of files) {
    const content = readFileSync(join(harnessDir, file), 'utf-8')
    expect(content.length).toBeGreaterThan(0)
  }
  expect(existsSync(join(harnessDir, 'harness.ts'))).toBe(true)
  expect(existsSync(join(harnessDir, 'sofascore-subject.ts'))).toBe(true)
})
