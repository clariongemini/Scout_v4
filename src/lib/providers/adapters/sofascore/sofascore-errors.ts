import { ProviderError } from '../../core/provider-error'

export class SofascoreError extends ProviderError {
  constructor(
    code: ProviderError['code'],
    message: string,
    retryable: boolean = false,
    retryAfterMs?: number,
  ) {
    super(code, message, retryable, retryAfterMs)
    this.name = 'SofascoreError'
  }
}
