import type { ProviderName } from '@/types/provider'
import type { ConflictDetector } from '../conflict/conflict-detector'
import type { ConflictReport } from '../conflict/conflict-types'
import { DefaultConflictDetector } from '../conflict/conflict-detector'
import type { IngestionRequest, IngestionResult } from '../ingestion/ingestion-service'
import type { ObservationStore } from '../storage/observation-store'
import type { IdentityResolver, IdentityResolution } from './resolver'
import type { PlayerIndex, IdentityProfile } from './identity-profile'
import type { MatchStrategy } from './player-mapping'
import type { PlayerMappingStore } from './mapping-store'

export interface ProviderPlayerIdentitySource {
  name?: string
  birthDate?: string
  club?: string
  team?: string
  position?: string
  citizenship?: string[]
  height?: number
  weight?: number
  foot?: string
}

export function extractIdentityProfile(source: ProviderPlayerIdentitySource): IdentityProfile | null {
  if (!source.name) return null
  return {
    name: source.name,
    birthDate: source.birthDate,
    club: source.club ?? source.team,
    position: source.position,
    citizenship: source.citizenship,
    heightCm: source.height,
    weightKg: source.weight,
    foot: source.foot,
  }
}

export interface IdentityResolutionInput {
  provider: ProviderName
  externalPlayerId: string
  identityProfile: IdentityProfile
}

export type ResolvedPlayer =
  | {
      status: 'LINKED'
      canonicalPlayerId: string
      source: 'mapping' | 'resolver'
      confidence: number
      matchStrategy: MatchStrategy
      resolution?: IdentityResolution
    }
  | { status: 'SUGGESTED'; resolution: IdentityResolution }
  | { status: 'UNRESOLVED'; resolution: IdentityResolution }

export interface IdentityResolutionServiceConfig {
  mappingStore: PlayerMappingStore
  resolver: IdentityResolver
  playerIndex: PlayerIndex
  observationStore?: ObservationStore
  conflictDetector?: ConflictDetector
  ingest?: (request: IngestionRequest) => Promise<IngestionResult>
}

export class IdentityResolutionService {
  private readonly conflictDetector: ConflictDetector

  constructor(private readonly config: IdentityResolutionServiceConfig) {
    this.conflictDetector = config.conflictDetector ?? new DefaultConflictDetector()
  }

  async resolvePlayer(input: IdentityResolutionInput): Promise<ResolvedPlayer> {
    const mapping = await this.config.mappingStore.getByProviderExternal(input.provider, input.externalPlayerId)
    if (mapping) {
      return {
        status: 'LINKED',
        canonicalPlayerId: mapping.playerId,
        source: 'mapping',
        confidence: mapping.confidence,
        matchStrategy: mapping.matchStrategy,
      }
    }

    const resolution = this.config.resolver.resolve(input.identityProfile, this.config.playerIndex)
    if (resolution.outcome === 'AUTO_LINK' && resolution.candidate) {
      return {
        status: 'LINKED',
        canonicalPlayerId: resolution.candidate.playerId,
        source: 'resolver',
        confidence: resolution.confidence,
        matchStrategy: resolution.matchStrategy ?? 'fuzzy',
        resolution,
      }
    }
    if (resolution.outcome === 'SUGGESTION') {
      return { status: 'SUGGESTED', resolution }
    }
    return { status: 'UNRESOLVED', resolution }
  }

  async detectConflicts(canonicalPlayerId: string): Promise<ConflictReport> {
    if (!this.config.observationStore) {
      throw new Error('IdentityResolutionService requires an observationStore to detect conflicts')
    }
    const observations = await this.config.observationStore.getByPlayerId(canonicalPlayerId)
    return this.conflictDetector.detect(canonicalPlayerId, observations)
  }

  async resolveAndIngest(
    input: IdentityResolutionInput,
    request: Omit<IngestionRequest, 'canonicalPlayerId'>,
  ): Promise<{ resolved: ResolvedPlayer; ingestion?: IngestionResult }> {
    const resolved = await this.resolvePlayer(input)
    if (resolved.status !== 'LINKED') {
      return { resolved }
    }
    if (!this.config.ingest) {
      return { resolved }
    }
    const ingestion = await this.config.ingest({
      ...request,
      canonicalPlayerId: resolved.canonicalPlayerId,
    })
    return { resolved, ingestion }
  }
}

export type { PlayerIndex, IdentityProfile } from './identity-profile'
export type { IdentityResolution } from './resolver'
export type { PlayerMapping, MatchStrategy } from './player-mapping'
