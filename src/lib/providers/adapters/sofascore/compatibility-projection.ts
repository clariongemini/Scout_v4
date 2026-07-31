import type { ProviderObservation } from '../../core/observation'
import type { PlayerDataJson } from '@/types/report'

export function observationsToPlayerDataJson(
  observations: ProviderObservation<unknown>[],
): Partial<PlayerDataJson> {
  const result: Record<string, unknown> = {}

  for (const obs of observations) {
    if (obs.status !== 'VALID') continue

    switch (obs.canonicalField) {
      case 'dateOfBirth':
        result.birthDate = obs.value as string
        break
      case 'height':
        result.height = (obs.value as { value: number }).value
        break
      case 'weight':
        result.weight = (obs.value as { value: number }).value
        break
      case 'position':
        result.position = obs.value as string
        break
      case 'foot':
        result.foot = obs.value as string
        break
      case 'citizenship':
        result.citizenship = obs.value as string[]
        break
      case 'shirtNumber':
        result.shirtNumber = obs.value as number
        break
    }
  }

  return result as Partial<PlayerDataJson>
}
