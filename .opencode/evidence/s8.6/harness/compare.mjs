import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(process.cwd(), '.opencode/evidence/s8.6')
const beforeDir = join(root, 'before')
const afterDir = join(root, 'after')

const scenarios = [
  'success-after-retry',
  'terminal-failure',
  'fresh-data-reused',
  'stale-refresh-failure',
  'cancellation-during-backoff',
  'storage-write-failure',
  'audit-lineage',
]

function load(dir, name) {
  return JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf-8'))
}

function nextStatuses(transitions) {
  return transitions.map((t) => t.split(' -> ').pop())
}

function auditSeq(ev) {
  return ev.auditEvents.map((e) => e.status).join('>')
}

function terminalCount(ev) {
  const term = ['FAILED', 'CANCELLED', 'COMPLETED']
  return ev.auditEvents.filter((e) => term.includes(e.status)).length
}

const comparisons = scenarios.map((scenario) => {
  const before = load(beforeDir, scenario)
  const after = load(afterDir, scenario)

  return {
    scenario,
    adapterCallCount: { before: before.adapterCallCount, after: after.adapterCallCount },
    stateTransitions: {
      before: nextStatuses(before.stateTransitions).join('>'),
      after: nextStatuses(after.stateTransitions).join('>'),
    },
    auditEventSequence: {
      before: auditSeq(before),
      after: auditSeq(after),
    },
    retryCounts: {
      provider: { before: before.providerRetryCount, after: after.providerRetryCount },
      storage: { before: before.storageRetryCount, after: after.storageRetryCount },
      audit: { before: before.auditRetryCount, after: after.auditRetryCount },
    },
    terminalEvents: {
      before: { count: terminalCount(before), status: before.terminalStatus, reason: before.terminalReason },
      after: { count: terminalCount(after), status: after.terminalStatus, reason: after.terminalReason },
    },
    persistedAuditAvailability: {
      before: { storeBacked: false, persistenceMode: before.persistenceMode },
      after: { storeBacked: after.persistenceMode !== 'in-memory', persistenceMode: after.persistenceMode },
    },
    reusedObservationLineage: {
      before: { reusedObservationIds: before.reusedObservationIds, sourceRunId: before.sourceRunId ?? null },
      after: { reusedObservationIds: after.reusedObservationIds, sourceRunId: after.sourceRunId ?? null },
    },
    rawAndObservationWrites: {
      before: { rawPayloadRefs: before.rawPayloadRefs.length, writtenObservationIds: before.writtenObservationIds.length },
      after: { rawPayloadRefs: after.rawPayloadRefs.length, writtenObservationIds: after.writtenObservationIds.length },
    },
    verdict: {
      stateTransitionsTruthful: (() => {
        const hasStorageTransitions = after.stateTransitions.some((t) => /RAW_STORED|NORMALIZED/.test(t))
        const writes = after.rawPayloadRefs.length + after.writtenObservationIds.length
        if (hasStorageTransitions) {
          return after.rawPayloadRefs.length > 0 && after.writtenObservationIds.length > 0
        }
        return writes === 0 || after.terminalStatus === 'FAILED'
      })(),
      terminalAuditEventWritten: terminalCount(after) >= 1,
      noStorageFailureAdapterReinvocation:
        scenario !== 'storage-write-failure' || after.adapterCallCount === before.adapterCallCount,
      domainsIsolated:
        scenario !== 'storage-write-failure' || (after.providerRetryCount === 0 && after.storageRetryCount > 0),
    },
  }
})

const allTruthful = comparisons.every((c) => Object.values(c.verdict).every(Boolean))

const output = {
  generatedAt: new Date().toISOString(),
  method: 'before/after evidence harness comparison (same 7 scenarios, pre-correction vs post-correction ingestion service)',
  scenarios: comparisons,
  overall: {
    stateTransitionsTruthfulAcrossAll: comparisons.every((c) => c.verdict.stateTransitionsTruthful),
    terminalAuditEventWrittenAcrossAll: comparisons.every((c) => c.verdict.terminalAuditEventWritten),
    allVerdictsPass: allTruthful,
  },
}

writeFileSync(join(root, 'evidence-comparison.json'), JSON.stringify(output, null, 2) + '\n')
console.log('comparison verdicts:', comparisons.map((c) => `${c.scenario}=${Object.values(c.verdict).every(Boolean) ? 'PASS' : 'FAIL'}`).join(', '))
