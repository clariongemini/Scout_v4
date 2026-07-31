import type { ProviderName, ProviderCapability } from '@/types/provider'
import type { ProviderIngestionResult } from './ingestion-result'

export interface ProviderRequest {
  providerPlayerId: string
  capabilities: ReadonlySet<ProviderCapability>
}

export interface ProviderExecutionContext {
  requestId: string
  signal?: AbortSignal
}

export const UNSUPPORTED_CAPABILITY = Symbol('UNSUPPORTED_CAPABILITY')

export type CapabilityResult<T> = T | typeof UNSUPPORTED_CAPABILITY

export interface ProviderAdapter {
  readonly name: ProviderName
  readonly capabilities: ReadonlySet<ProviderCapability>
  fetch(
    request: ProviderRequest,
    context: ProviderExecutionContext,
  ): Promise<ProviderIngestionResult>
}
