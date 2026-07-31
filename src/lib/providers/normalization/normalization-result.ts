export type NormalizationStatus = 'NORMALIZED' | 'UNAVAILABLE' | 'UNMAPPED' | 'INVALID'

export interface NormalizationIssue {
  code: string
  message: string
  rawValue: unknown
}

export interface NormalizedResult<T> {
  readonly status: 'NORMALIZED'
  readonly value: T
  readonly rawValue: unknown
  readonly normalizationVersion: string
  readonly issues: readonly NormalizationIssue[]
}

export interface UnavailableResult {
  readonly status: 'UNAVAILABLE'
  readonly value: null
  readonly rawValue: unknown
  readonly normalizationVersion: string
  readonly issues: readonly NormalizationIssue[]
}

export interface UnmappedResult {
  readonly status: 'UNMAPPED'
  readonly value: null
  readonly rawValue: unknown
  readonly normalizationVersion: string
  readonly issues: readonly NormalizationIssue[]
}

export interface InvalidResult {
  readonly status: 'INVALID'
  readonly value: null
  readonly rawValue: unknown
  readonly normalizationVersion: string
  readonly issues: readonly NormalizationIssue[]
}

export type NormalizationResult<T> = NormalizedResult<T> | UnavailableResult | UnmappedResult | InvalidResult

export function normalized<T>(value: T, rawValue: unknown, version: string): NormalizationResult<T> {
  return Object.freeze({
    status: 'NORMALIZED',
    value,
    rawValue,
    normalizationVersion: version,
    issues: [],
  })
}

export function unavailable(rawValue: unknown, version: string, message?: string): NormalizationResult<never> {
  const issues: NormalizationIssue[] = message ? [{ code: 'UNAVAILABLE', message, rawValue }] : []
  return Object.freeze({
    status: 'UNAVAILABLE',
    value: null,
    rawValue,
    normalizationVersion: version,
    issues,
  })
}

export function unmapped(rawValue: unknown, version: string, message: string): NormalizationResult<never> {
  return Object.freeze({
    status: 'UNMAPPED',
    value: null,
    rawValue,
    normalizationVersion: version,
    issues: [{ code: 'UNMAPPED', message, rawValue }],
  })
}

export function invalid<T>(rawValue: unknown, version: string, issues: NormalizationIssue[]): NormalizationResult<T> {
  return Object.freeze({
    status: 'INVALID',
    value: null,
    rawValue,
    normalizationVersion: version,
    issues: Object.freeze([...issues]),
  })
}
