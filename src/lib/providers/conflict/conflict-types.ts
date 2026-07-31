import type { ObservationRecord } from '../storage/types'

export type ConflictSeverity = 'CORROBORATED' | 'MINOR' | 'MAJOR'

export interface FieldResolution {
  chosenObservationId: string
  provider: string
  rationale: string[]
}

export interface FieldConflict {
  canonicalPlayerId: string
  canonicalField: string
  providers: string[]
  severity: ConflictSeverity
  observations: ObservationRecord[]
  resolution?: FieldResolution
}

export interface ConflictSummary {
  total: number
  corroborated: number
  minor: number
  major: number
}

export interface ConflictReport {
  canonicalPlayerId: string
  generatedAt: string
  conflicts: FieldConflict[]
  summary: ConflictSummary
}
