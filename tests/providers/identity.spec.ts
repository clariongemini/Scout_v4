import { test, expect } from '@playwright/test'
import { MemoryPlayerMappingStore } from '../../src/lib/providers/identity/memory-mapping-store'
import { FilesystemPlayerMappingStore } from '../../src/lib/providers/identity/filesystem-mapping-store'
import { seedPlayerMappings } from '../../src/lib/providers/identity/seed-mappings'
import type { PlayerMapping } from '../../src/lib/providers/identity/player-mapping'
import {
  AUTO_LINK_THRESHOLD,
  normalizeName,
  nameSimilarity,
  stringDistance,
} from '../../src/lib/providers/identity/confidence'
import { DefaultIdentityResolver } from '../../src/lib/providers/identity/resolver'
import type { IdentityResolver, IdentityResolution } from '../../src/lib/providers/identity/resolver'
import type { CanonicalPlayerCandidate, IdentityProfile } from '../../src/lib/providers/identity/identity-profile'
import { IdentityResolutionService, extractIdentityProfile } from '../../src/lib/providers/identity/identity-service'
import { DefaultConflictDetector } from '../../src/lib/providers/conflict/conflict-detector'
import { MemoryObservationStore } from '../../src/lib/providers/storage/memory-observation-store'
import type { ObservationRecord } from '../../src/lib/providers/storage/types'

const TEST_MAPPING: PlayerMapping = {
  id: 'map-1',
  playerId: '31826',
  provider: 'sofascore',
  externalId: '824509',
  lastSyncedAt: '2026-07-31T00:00:00.000Z',
  confidence: 0.95,
  matchStrategy: 'exact',
}

const CANDIDATES: CanonicalPlayerCandidate[] = [
  { playerId: '31826', name: 'Gianluigi Donnarumma', birthDate: '1999-02-25', club: 'PSG', position: 'GK', citizenship: ['Italy'] },
  { playerId: '31827', name: 'Davinson Sánchez', birthDate: '1996-06-12', club: 'Galatasaray', position: 'CB', citizenship: ['Colombia'] },
  { playerId: '31828', name: 'Mauro Icardi', birthDate: '1993-02-19', club: 'Galatasaray', position: 'FW', citizenship: ['Argentina'] },
  { playerId: '31829', name: 'Barış Alper Yılmaz', birthDate: '2000-05-23', club: 'Galatasaray', position: 'WING', citizenship: ['Turkey'] },
]

function resolve(profile: IdentityProfile, index: CanonicalPlayerCandidate[] = CANDIDATES): IdentityResolution {
  const resolver: IdentityResolver = new DefaultIdentityResolver()
  return resolver.resolve(profile, index)
}

test('AUTO_LINK_THRESHOLD is 0.90', () => {
  expect(AUTO_LINK_THRESHOLD).toBe(0.9)
})

test('normalizeName strips accents and case', () => {
  expect(normalizeName('Barış Alper Yılmaz')).toBe('baris alper yilmaz')
  expect(normalizeName('  Gianluigi   Donnarumma  ')).toBe('gianluigi donnarumma')
})

test('stringDistance and nameSimilarity behave as expected', () => {
  expect(stringDistance('kitten', 'sitting')).toBe(3)
  expect(stringDistance('abc', 'abc')).toBe(0)
  expect(nameSimilarity('Gianluigi Donnarumma', 'Gianluigi Donnarumma')).toBe(1)
  expect(nameSimilarity('Barış Alper Yılmaz', 'Baris Alper Yilmaz')).toBe(1)
})

test('exact name + birthDate yields AUTO_LINK', () => {
  const r = resolve({ name: 'Gianluigi Donnarumma', birthDate: '1999-02-25' })
  expect(r.outcome).toBe('AUTO_LINK')
  expect(r.candidate?.playerId).toBe('31826')
  expect(r.confidence).toBeGreaterThanOrEqual(AUTO_LINK_THRESHOLD)
  expect(r.matchStrategy).toBe('exact')
})

test('exact name + club yields AUTO_LINK', () => {
  const r = resolve({ name: 'Gianluigi Donnarumma', club: 'PSG' })
  expect(r.outcome).toBe('AUTO_LINK')
  expect(r.candidate?.playerId).toBe('31826')
})

test('accent-insensitive name + club yields AUTO_LINK', () => {
  const r = resolve({ name: 'Barış Alper Yılmaz', club: 'Galatasaray' })
  expect(r.outcome).toBe('AUTO_LINK')
  expect(r.candidate?.playerId).toBe('31829')
})

test('fuzzy name below threshold yields SUGGESTION, never AUTO_LINK', () => {
  const r = resolve({ name: 'Gianluigi Donaruma', club: 'Galatasaray', position: 'GK' })
  expect(r.outcome).toBe('SUGGESTION')
  expect(r.confidence).toBeLessThan(AUTO_LINK_THRESHOLD)
  expect(r.matchStrategy).toBe('fuzzy')
  expect(r.reasons.join(' ')).toContain('below auto-link threshold')
})

test('no candidate yields NO_MATCH with reasons', () => {
  const r = resolve({ name: 'Lionel Messi', club: 'Inter Miami' })
  expect(r.outcome).toBe('NO_MATCH')
  expect(r.confidence).toBe(0)
})

test('ambiguous tie above threshold yields SUGGESTION', () => {
  const twins: CanonicalPlayerCandidate[] = [
    { playerId: 'a1', name: 'Same Name', birthDate: '2000-01-01', club: 'Same Club' },
    { playerId: 'a2', name: 'Same Name', birthDate: '2000-01-01', club: 'Same Club' },
  ]
  const r = resolve({ name: 'Same Name', birthDate: '2000-01-01', club: 'Same Club' }, twins)
  expect(r.outcome).toBe('SUGGESTION')
  expect(r.reasons.join(' ')).toContain('ambiguous tie')
})

test('empty player index yields NO_MATCH', () => {
  const r = resolve({ name: 'Gianluigi Donnarumma' }, [])
  expect(r.outcome).toBe('NO_MATCH')
})


test('seed yields exactly 4 sofascore mappings with correct playerIds', async () => {
  const seed = seedPlayerMappings()
  expect(seed).toHaveLength(4)
  const byExternal = new Map(seed.map((m) => [m.externalId, m]))
  expect(byExternal.get('824509')?.playerId).toBe('31826')
  expect(byExternal.get('233114')?.playerId).toBe('31828')
  expect(byExternal.get('566102')?.playerId).toBe('31827')
  expect(byExternal.get('904096')?.playerId).toBe('31829')
})

test('seed mappings use seed strategy, confidence 1.0, and sorted by playerId', () => {
  const seed = seedPlayerMappings()
  for (const m of seed) {
    expect(m.matchStrategy).toBe('seed')
    expect(m.confidence).toBe(1.0)
    expect(m.provider).toBe('sofascore')
  }
  const ids = seed.map((m) => m.playerId)
  expect(ids).toEqual([...ids].sort())
})

test('memory store round-trips mappings', async () => {
  const store = new MemoryPlayerMappingStore()
  await store.save(TEST_MAPPING)
  const found = await store.getByProviderExternal('sofascore', '824509')
  expect(found).toEqual(TEST_MAPPING)
  const byPlayer = await store.getByPlayerId('31826')
  expect(byPlayer).toHaveLength(1)
  expect(await store.getAll()).toHaveLength(1)
})

test('memory store returns null for unknown external id', async () => {
  const store = new MemoryPlayerMappingStore()
  expect(await store.getByProviderExternal('sofascore', '999999')).toBeNull()
})

test('memory store seeded from seedPlayerMappings resolves all 4 players', async () => {
  const store = new MemoryPlayerMappingStore(seedPlayerMappings())
  expect(await store.getAll()).toHaveLength(4)
  expect((await store.getByProviderExternal('sofascore', '824509'))?.playerId).toBe('31826')
  expect(await store.getByProviderExternal('fbref', '824509')).toBeNull()
})

test('memory store saveMany persists all mappings', async () => {
  const store = new MemoryPlayerMappingStore()
  const second: PlayerMapping = { ...TEST_MAPPING, id: 'map-2', externalId: '233114', playerId: '31828' }
  const ids = await store.saveMany([TEST_MAPPING, second])
  expect(ids).toEqual(['map-1', 'map-2'])
  expect(await store.getAll()).toHaveLength(2)
})

test('filesystem store round-trips and queries', async () => {
  const base = joinTmp()
  const store = new FilesystemPlayerMappingStore(base)
  await store.save(TEST_MAPPING)
  const found = await store.getByProviderExternal('sofascore', '824509')
  expect(found?.playerId).toBe('31826')
  const byPlayer = await store.getByPlayerId('31826')
  expect(byPlayer).toHaveLength(1)
  expect(await store.getAll()).toHaveLength(1)
  expect(await store.getByProviderExternal('fbref', '824509')).toBeNull()
})

test('filesystem store persists across instances', async () => {
  const base = joinTmp()
  const storeA = new FilesystemPlayerMappingStore(base)
  await storeA.save(TEST_MAPPING)
  const storeB = new FilesystemPlayerMappingStore(base)
  expect((await storeB.getByProviderExternal('sofascore', '824509'))?.matchStrategy).toBe('exact')
})

function joinTmp(): string {
  return `/tmp/s9-mapping-store-${Math.random().toString(36).slice(2)}`
}

function obs(partial: Partial<ObservationRecord> & { id: string; provider: ObservationRecord['provider']; value: unknown }): ObservationRecord {
  return {
    id: partial.id,
    ingestionRunId: partial.ingestionRunId ?? 'run-1',
    canonicalPlayerId: partial.canonicalPlayerId ?? '31826',
    provider: partial.provider,
    providerPlayerId: partial.providerPlayerId ?? 'ext-1',
    canonicalField: partial.canonicalField ?? 'height',
    value: partial.value,
    valueType: partial.valueType ?? 'number',
    status: partial.status ?? 'VALID',
    confidence: partial.confidence ?? 1,
    rawPayloadRef: partial.rawPayloadRef ?? 'raw/1',
    normalizationVersion: partial.normalizationVersion ?? '1.0',
    fetchedAt: partial.fetchedAt ?? '2026-07-31T00:00:00.000Z',
    observedAt: partial.observedAt,
    metadata: partial.metadata,
  }
}

test('known player resolves via mapping store without candidate scoring', async () => {
  let resolverCalled = false
  const resolver: IdentityResolver = {
    resolve: () => {
      resolverCalled = true
      throw new Error('resolver must not be called for mapped players')
    },
  }
  const store = new MemoryPlayerMappingStore(seedPlayerMappings())
  const service = new IdentityResolutionService({ mappingStore: store, resolver, playerIndex: CANDIDATES })
  const result = await service.resolvePlayer({ provider: 'sofascore', externalPlayerId: '824509', identityProfile: { name: 'irrelevant' } })
  expect(result.status).toBe('LINKED')
  if (result.status === 'LINKED') {
    expect(result.canonicalPlayerId).toBe('31826')
    expect(result.source).toBe('mapping')
    expect(result.matchStrategy).toBe('seed')
  }
  expect(resolverCalled).toBe(false)
})

test('unknown player with matching profile resolves to SUGGESTION, no auto-ingest', async () => {
  const store = new MemoryPlayerMappingStore(seedPlayerMappings())
  const service = new IdentityResolutionService({ mappingStore: store, resolver: new DefaultIdentityResolver(), playerIndex: CANDIDATES })
  const result = await service.resolvePlayer({
    provider: 'fbref',
    externalPlayerId: 'unknown-1',
    identityProfile: { name: 'Gianluigi Donaruma', club: 'PSG', position: 'GK', citizenship: ['Italy'], heightCm: 196 },
  })
  expect(result.status).toBe('SUGGESTED')
  expect(result.status).not.toBe('LINKED')
})

test('no matching profile yields UNRESOLVED', async () => {
  const store = new MemoryPlayerMappingStore(seedPlayerMappings())
  const service = new IdentityResolutionService({ mappingStore: store, resolver: new DefaultIdentityResolver(), playerIndex: CANDIDATES })
  const result = await service.resolvePlayer({
    provider: 'fbref',
    externalPlayerId: 'unknown-2',
    identityProfile: { name: 'Lionel Messi', club: 'Inter Miami' },
  })
  expect(result.status).toBe('UNRESOLVED')
})

test('conflict report generated for two-provider scenario from stored observations', async () => {
  const store = new MemoryObservationStore()
  await store.saveMany([
    obs({ id: 'a', provider: 'sofascore', canonicalPlayerId: '31826', canonicalField: 'height', value: 196, fetchedAt: '2026-07-31T00:00:00.000Z' }),
    obs({ id: 'b', provider: 'fbref', canonicalPlayerId: '31826', canonicalField: 'height', value: 170, fetchedAt: '2026-07-30T00:00:00.000Z' }),
  ])
  const service = new IdentityResolutionService({
    mappingStore: new MemoryPlayerMappingStore(),
    resolver: new DefaultIdentityResolver(),
    playerIndex: CANDIDATES,
    observationStore: store,
    conflictDetector: new DefaultConflictDetector(),
  })
  const report = await service.detectConflicts('31826')
  expect(report.canonicalPlayerId).toBe('31826')
  expect(report.summary.total).toBe(1)
  expect(report.summary.major).toBe(1)
  expect(report.conflicts[0].resolution?.chosenObservationId).toBe('a')
})

test('resolveAndIngest calls ingest only for LINKED players', async () => {
  let ingestCalls = 0
  const service = new IdentityResolutionService({
    mappingStore: new MemoryPlayerMappingStore(seedPlayerMappings()),
    resolver: new DefaultIdentityResolver(),
    playerIndex: CANDIDATES,
    ingest: async (request) => {
      ingestCalls++
      expect(request.canonicalPlayerId).toBe('31826')
      expect(request.provider).toBe('sofascore')
      return {
        runId: 'run-9',
        status: 'COMPLETED',
        observations: [],
        quarantined: [],
        attempts: 1,
        totalDurationMs: 1,
        adapterCalled: true,
        rawPayloadStored: true,
        observationsWritten: 0,
        reusedObservationIds: [],
        providerRetryCount: 0,
        storageRetryCount: 0,
        auditRetryCount: 0,
      }
    },
  })
  const { resolved, ingestion } = await service.resolveAndIngest(
    { provider: 'sofascore', externalPlayerId: '824509', identityProfile: { name: 'irrelevant' } },
    { provider: 'sofascore', providerPlayerId: '824509', capabilities: new Set(['PROFILE']), fields: ['height'] },
  )
  expect(resolved.status).toBe('LINKED')
  expect(ingestion?.status).toBe('COMPLETED')
  expect(ingestCalls).toBe(1)
})

test('extractIdentityProfile maps provider player identity source', () => {
  const profile = extractIdentityProfile({
    name: 'Gianluigi Donnarumma',
    birthDate: '1999-02-25',
    team: 'PSG',
    position: 'GK',
    citizenship: ['Italy'],
    height: 196,
    weight: 90,
    foot: 'right',
  })
  expect(profile).not.toBeNull()
  expect(profile?.club).toBe('PSG')
  expect(profile?.heightCm).toBe(196)
  expect(extractIdentityProfile({ position: 'GK' })).toBeNull()
})
