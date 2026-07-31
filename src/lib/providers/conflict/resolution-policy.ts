import type { ProviderName } from '@/types/provider'
import type { FieldConflict, FieldResolution } from './conflict-types'

export const DEFAULT_PROVIDER_PRIORITY: ProviderName[] = ['sofascore', 'fbref', 'fotmob', 'transfermarkt', 'opta', 'wyscout', 'manual']

export interface ResolutionPolicy {
  providerPriority: ProviderName[]
}

export function resolveConflict(
  observations: FieldConflict['observations'],
  policy: ResolutionPolicy = { providerPriority: DEFAULT_PROVIDER_PRIORITY },
): FieldResolution | undefined {
  if (observations.length === 0) return undefined

  const priorityIndex = new Map(policy.providerPriority.map((p, i) => [p, i]))
  const sorted = [...observations].sort((a, b) => {
    const byFreshness = b.fetchedAt.localeCompare(a.fetchedAt)
    if (byFreshness !== 0) return byFreshness
    const byConfidence = b.confidence - a.confidence
    if (byConfidence !== 0) return byConfidence
    const aIndex = priorityIndex.get(a.provider) ?? policy.providerPriority.length
    const bIndex = priorityIndex.get(b.provider) ?? policy.providerPriority.length
    return aIndex - bIndex
  })

  const chosen = sorted[0]
  const rationale: string[] = ['freshest fetchedAt']
  if (sorted.length > 1) {
    const second = sorted[1]
    if (second.fetchedAt !== chosen.fetchedAt) {
      rationale.push(`${chosen.provider} newer than ${second.provider}`)
    } else if (second.confidence !== chosen.confidence) {
      rationale.push(`${chosen.provider} higher confidence`)
    } else {
      rationale.push(`${chosen.provider} higher provider priority`)
    }
  }

  return { chosenObservationId: chosen.id, provider: chosen.provider, rationale }
}
