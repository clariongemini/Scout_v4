import type { CanonicalPlayerField } from '@/types/provider'
import type { ObservationRecord } from '../storage/types'

export interface FreshnessPolicy {
  readonly ttlByField: ReadonlyMap<CanonicalPlayerField, number>
  readonly defaultTtlMs: number
}

export const DEFAULT_FRESHNESS_POLICY: FreshnessPolicy = {
  defaultTtlMs: 24 * 60 * 60 * 1000,
  ttlByField: new Map<CanonicalPlayerField, number>([
    ['goals', 6 * 60 * 60 * 1000],
    ['assists', 6 * 60 * 60 * 1000],
    ['minutesPlayed', 6 * 60 * 60 * 1000],
    ['rating', 6 * 60 * 60 * 1000],
    ['club', 7 * 24 * 60 * 60 * 1000],
    ['marketValue', 14 * 24 * 60 * 60 * 1000],
    ['contractExpiry', 7 * 24 * 60 * 60 * 1000],
    ['dateOfBirth', 365 * 24 * 60 * 60 * 1000],
    ['height', 30 * 24 * 60 * 60 * 1000],
    ['weight', 30 * 24 * 60 * 60 * 1000],
    ['position', 30 * 24 * 60 * 60 * 1000],
    ['foot', 30 * 24 * 60 * 60 * 1000],
  ]),
}

export type FreshnessStatus =
  | { status: 'fresh' }
  | { status: 'stale' }
  | { status: 'missing' }

export function checkFreshness(
  observation: ObservationRecord | null,
  field: CanonicalPlayerField,
  policy: FreshnessPolicy,
  nowMs: number,
): FreshnessStatus {
  if (observation === null) {
    return { status: 'missing' }
  }

  const fetchedAtMs = new Date(observation.fetchedAt).getTime()
  const ageMs = nowMs - fetchedAtMs
  const ttlMs = policy.ttlByField.get(field) ?? policy.defaultTtlMs

  if (ageMs >= ttlMs) {
    return { status: 'stale' }
  }

  return { status: 'fresh' }
}

export function isFresh(observation: ObservationRecord | null, field: CanonicalPlayerField, policy: FreshnessPolicy, nowMs: number): boolean {
  return checkFreshness(observation, field, policy, nowMs).status === 'fresh'
}
