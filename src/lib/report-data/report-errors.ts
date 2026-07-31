export class ReportError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message)
    this.name = 'ReportError'
  }
}

export class ReportNotFoundError extends ReportError {
  constructor(reportId: string) {
    super(`Report not found: ${reportId}`, 'REPORT_NOT_FOUND')
    this.name = 'ReportNotFoundError'
  }
}

export class InvalidReportIdError extends ReportError {
  constructor(reportId: string) {
    super(`Invalid report ID: ${reportId}`, 'INVALID_REPORT_ID')
    this.name = 'InvalidReportIdError'
  }
}

export class SourceUnavailableError extends ReportError {
  constructor(source: string, detail?: string) {
    super(`Source unavailable: ${source}${detail ? ` (${detail})` : ''}`, 'SOURCE_UNAVAILABLE')
    this.name = 'SourceUnavailableError'
  }
}

export class SnapshotCorruptError extends ReportError {
  constructor(path: string, detail?: string) {
    super(`Snapshot corrupt: ${path}${detail ? ` (${detail})` : ''}`, 'SNAPSHOT_CORRUPT')
    this.name = 'SnapshotCorruptError'
  }
}

export class DataValidationFailedError extends ReportError {
  constructor(path: string, expected: string, actual: string) {
    super(`Data validation failed at ${path}: expected ${expected}, got ${actual}`, 'DATA_VALIDATION_FAILED')
    this.name = 'DataValidationFailedError'
  }
}

export class DataIncompleteError extends ReportError {
  constructor(detail: string) {
    super(`Data incomplete: ${detail}`, 'DATA_INCOMPLETE')
    this.name = 'DataIncompleteError'
  }
}

export class InternalDataError extends ReportError {
  constructor(detail: string) {
    super(`Internal data error: ${detail}`, 'INTERNAL_DATA_ERROR')
    this.name = 'InternalDataError'
  }
}
