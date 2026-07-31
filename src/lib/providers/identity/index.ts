export type { PlayerMapping, NewPlayerMapping, MatchStrategy } from './player-mapping'
export type { PlayerMappingStore } from './mapping-store'
export { MemoryPlayerMappingStore } from './memory-mapping-store'
export { FilesystemPlayerMappingStore } from './filesystem-mapping-store'
export { DatabasePlayerMappingStore } from './database-mapping-store'
export { seedPlayerMappings } from './seed-mappings'
export type { IdentityProfile, CanonicalPlayerCandidate, PlayerIndex } from './identity-profile'
export {
  AUTO_LINK_THRESHOLD,
  MIN_SIGNAL_THRESHOLD,
  normalizeName,
  stringDistance,
  nameSimilarity,
  confidenceForName,
  dateMatches,
  clubMatches,
  positionMatches,
  citizenshipMatches,
  scoreCandidate,
} from './confidence'
export type { CandidateScore } from './confidence'
export { DefaultIdentityResolver } from './resolver'
export type { IdentityResolver, IdentityResolution, ResolutionOutcome } from './resolver'
export { IdentityResolutionService, extractIdentityProfile } from './identity-service'
export type {
  IdentityResolutionServiceConfig,
  IdentityResolutionInput,
  ResolvedPlayer,
  ProviderPlayerIdentitySource,
} from './identity-service'
