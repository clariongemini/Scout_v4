import type { ScrapedPlayerPayload, ScrapedStatisticsPayload, ScrapedCharacteristicsPayload } from './sofascore-dto'
import { SofascoreError } from './sofascore-errors'

export function guardPlayerPayload(raw: unknown): ScrapedPlayerPayload {
  if (!raw || typeof raw !== 'object') {
    throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', 'player payload must be a non-null object', false)
  }
  const obj = raw as Record<string, unknown>

  if (typeof obj.url !== 'string' || typeof obj.status !== 'number') {
    throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', 'player payload missing url or status', false)
  }

  if (!obj.body || typeof obj.body !== 'object') {
    throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', 'player payload missing body', false)
  }

  const body = obj.body as Record<string, unknown>
  if (!body.player || typeof body.player !== 'object') {
    throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', 'player payload missing player object', false)
  }

  const player = body.player as Record<string, unknown>
  if (typeof player.id !== 'number') {
    throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', 'player payload missing player.id', false)
  }

  return raw as ScrapedPlayerPayload
}

export function guardStatisticsPayload(raw: unknown): ScrapedStatisticsPayload {
  if (!raw || typeof raw !== 'object') {
    throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', 'statistics payload must be a non-null object', false)
  }
  const obj = raw as Record<string, unknown>

  if (!Array.isArray(obj.statistics)) {
    throw new SofascoreError(
      'SOFASCORE_PAYLOAD_INVALID',
      'statistics payload must contain a "statistics" array of team rows',
      false,
    )
  }

  for (const [index, row] of obj.statistics.entries()) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', `statistics row ${index} must be a non-null object`, false)
    }
    const r = row as Record<string, unknown>
    if (!r.team || typeof r.team !== 'object' || Array.isArray(r.team)) {
      throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', `statistics row ${index} missing team object`, false)
    }
    const team = r.team as Record<string, unknown>
    if (typeof team.id !== 'number') {
      throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', `statistics row ${index} missing team.id`, false)
    }
    if (typeof r.appearances !== 'number') {
      throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', `statistics row ${index} missing numeric appearances`, false)
    }
    if (typeof r.goals !== 'number') {
      throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', `statistics row ${index} missing numeric goals`, false)
    }
    if (typeof r.debutTimestamp !== 'number') {
      throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', `statistics row ${index} missing numeric debutTimestamp`, false)
    }
  }

  return raw as ScrapedStatisticsPayload
}

export function guardCharacteristicsPayload(raw: unknown): ScrapedCharacteristicsPayload {
  if (!raw || typeof raw !== 'object') {
    throw new SofascoreError('SOFASCORE_PAYLOAD_INVALID', 'characteristics payload must be a non-null object', false)
  }
  return raw as ScrapedCharacteristicsPayload
}
