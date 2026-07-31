import type { CanonicalPlayerField } from '@/types/provider'
import type { ObservationRecord } from '../storage/types'
import type { ConflictReport, ConflictSeverity, FieldConflict } from './conflict-types'
import { resolveConflict, DEFAULT_PROVIDER_PRIORITY } from './resolution-policy'
import type { ResolutionPolicy } from './resolution-policy'

const NUMERIC_EPSILON = 1e-6
const MINOR_DELTA_FRACTION = 0.05

export interface ConflictDetector {
  detect(canonicalPlayerId: string, observations: ObservationRecord[]): ConflictReport
}

function isMeasurement(value: unknown): value is { value: number; unit?: string } {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
    && typeof (value as { value: unknown }).value === 'number'
}

function toCanonicalNumber(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (isMeasurement(value)) {
    const unit = value.unit ?? 'unit'
    if (unit === 'cm' || unit === 'kg' || unit === 'm' || unit === 'km') {
      const multiplier = unit === 'm' ? 100 : unit === 'km' ? 1000 : 1
      return value.value * multiplier
    }
    return value.value
  }
  return null
}

function normalizeString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  return value
    .toLowerCase()
    .replace(/\b(foot|feet)\b/g, '')
    .replace(/[\s'-]/g, '')
}

function arraysEquivalent(a: unknown[], b: unknown[]): boolean {
  if (a.length !== b.length) return false
  const aSorted = [...a].sort((x, y) => String(x).localeCompare(String(y)))
  const bSorted = [...b].sort((x, y) => String(x).localeCompare(String(y)))
  return aSorted.every((v, i) => scalarEquivalent(v, bSorted[i]))
}

function scalarEquivalent(a: unknown, b: unknown): boolean {
  const aNum = toCanonicalNumber(a)
  const bNum = toCanonicalNumber(b)
  if (aNum !== null && bNum !== null) {
    return Math.abs(aNum - bNum) <= NUMERIC_EPSILON
  }
  const aStr = normalizeString(a)
  const bStr = normalizeString(b)
  if (aStr !== null && bStr !== null) return aStr === bStr
  return a === b
}

export function valuesEquivalent(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return arraysEquivalent(a, b)
  return scalarEquivalent(a, b)
}

export function severityFor(a: unknown, b: unknown): ConflictSeverity {
  if (valuesEquivalent(a, b)) return 'CORROBORATED'

  const aNum = toCanonicalNumber(a)
  const bNum = toCanonicalNumber(b)
  if (aNum !== null && bNum !== null) {
    const maxAbs = Math.max(Math.abs(aNum), Math.abs(bNum), 1)
    if (Math.abs(aNum - bNum) / maxAbs <= MINOR_DELTA_FRACTION) return 'MINOR'
    return 'MAJOR'
  }

  const aStr = normalizeString(a)
  const bStr = normalizeString(b)
  if (aStr !== null && bStr !== null) {
    if (aStr.length === 0 || bStr.length === 0) return 'MAJOR'
    const distance = levenshtein(aStr, bStr)
    const maxLen = Math.max(aStr.length, bStr.length)
    if (distance / maxLen <= 0.2) return 'MINOR'
    return 'MAJOR'
  }

  return 'MAJOR'
}

function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0) return n
  if (n === 0) return m
  const prev = new Array<number>(n + 1)
  const curr = new Array<number>(n + 1)
  for (let j = 0; j <= n; j++) prev[j] = j
  for (let i = 1; i <= m; i++) {
    curr[0] = i
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost)
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j]
  }
  return prev[n]
}

export class DefaultConflictDetector implements ConflictDetector {
  constructor(private readonly policy: ResolutionPolicy = { providerPriority: DEFAULT_PROVIDER_PRIORITY }) {}

  detect(canonicalPlayerId: string, observations: ObservationRecord[]): ConflictReport {
    const byField = new Map<CanonicalPlayerField, ObservationRecord[]>()
    for (const obs of observations) {
      if (obs.canonicalPlayerId !== canonicalPlayerId) continue
      const field = obs.canonicalField as CanonicalPlayerField
      const list = byField.get(field) ?? []
      list.push(obs)
      byField.set(field, list)
    }

    const conflicts: FieldConflict[] = []
    for (const [field, fieldObservations] of byField) {
      const providers = [...new Set(fieldObservations.map((o) => o.provider))]
      if (providers.length < 2) continue

      const severity = this.combinedSeverity(fieldObservations)
      const conflict: FieldConflict = {
        canonicalPlayerId,
        canonicalField: field,
        providers,
        severity,
        observations: fieldObservations,
      }

      if (severity !== 'CORROBORATED') {
        conflict.resolution = resolveConflict(fieldObservations, this.policy)
      }

      conflicts.push(conflict)
    }

    conflicts.sort((a, b) => a.canonicalField.localeCompare(b.canonicalField))

    const summary = {
      total: conflicts.length,
      corroborated: conflicts.filter((c) => c.severity === 'CORROBORATED').length,
      minor: conflicts.filter((c) => c.severity === 'MINOR').length,
      major: conflicts.filter((c) => c.severity === 'MAJOR').length,
    }

    return {
      canonicalPlayerId,
      generatedAt: new Date().toISOString(),
      conflicts,
      summary,
    }
  }

  private combinedSeverity(observations: ObservationRecord[]): ConflictSeverity {
    let severity: ConflictSeverity = 'CORROBORATED'
    for (let i = 0; i < observations.length; i++) {
      for (let j = i + 1; j < observations.length; j++) {
        const pairSeverity = severityFor(observations[i].value, observations[j].value)
        if (pairSeverity === 'MAJOR') return 'MAJOR'
        if (pairSeverity === 'MINOR' && severity === 'CORROBORATED') severity = 'MINOR'
      }
    }
    return severity
  }
}
