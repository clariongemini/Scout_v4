import type { NormalizationIssue } from './normalization-result'

export class NormalizationError extends Error {
  constructor(
    public readonly issues: readonly NormalizationIssue[],
    message?: string,
  ) {
    super(message ?? issues.map((i) => `${i.code}: ${i.message}`).join('; '))
    this.name = 'NormalizationError'
  }
}
