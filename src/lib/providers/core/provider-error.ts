export type ProviderErrorCode =
  | 'UNSUPPORTED_CAPABILITY'
  | 'IDENTITY_MAPPING_REQUIRED'
  | 'INVALID_RESPONSE'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'STORAGE_ERROR'
  | 'AUDIT_WRITE_FAILED'
  | 'INTERNAL_ERROR'
  | 'SOFASCORE_PAYLOAD_INVALID'
  | 'SOFASCORE_ENDPOINT_UNSUPPORTED'
  | 'SOFASCORE_SNAPSHOT_MISSING'
  | 'SOFASCORE_SNAPSHOT_CORRUPT'
  | 'NORMALIZATION_FAILED'
  | 'INGESTION_CANCELLED'
  | 'INGESTION_TIMEOUT'

export class ProviderError extends Error {
  constructor(
    public readonly code: ProviderErrorCode,
    message: string,
    public readonly retryable: boolean = false,
    public readonly retryAfterMs?: number,
    public readonly retryAfterDate?: string,
  ) {
    super(message)
    this.name = 'ProviderError'
  }
}

export function isProviderError(err: unknown): err is ProviderError {
  return err instanceof ProviderError
}
