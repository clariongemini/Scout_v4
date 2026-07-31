import type { ProviderCapability } from '@/types/provider'

const CAPS: readonly ProviderCapability[] = Object.freeze([
  'PLAYER_IDENTITY',
  'PROFILE',
  'MATCH_STATISTICS',
  'CAREER',
  'TRANSFER_HISTORY',
  'MARKET_VALUE',
  'CONTRACT',
  'POSITION_USAGE',
])

export const SOFASCORE_CAPABILITIES: ReadonlySet<ProviderCapability> = new Set(CAPS)
