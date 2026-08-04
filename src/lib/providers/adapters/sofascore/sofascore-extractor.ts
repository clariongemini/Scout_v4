import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { SOFASCORE_PLAYERS } from '@/lib/report-data/player-registry'
import type { PlayerInfo } from '@/lib/report-data/player-registry'
import { SofascoreError } from './sofascore-errors'
import { guardStatisticsPayload } from './sofascore-guards'
import type { ScrapedStatisticsTeamRow } from './sofascore-dto'
import { createObservation } from '../../core/observation'
import type { ProviderObservation } from '../../core/observation'
import type { CanonicalPlayerField } from '@/types/provider'

const SCRAPED_DIR = join(process.cwd(), '.scraped')
const STATISTICS_NORMALIZATION_VERSION = '1.0'

export interface ExtractedField {
  sofastKey: string
  canonicalField: string
  rawValue: unknown
}

export interface ExtractedProfile {
  sofascoreId: string
  playerInfo: PlayerInfo
  fields: ExtractedField[]
}

export interface ExtractedStatistics {
  rows: ScrapedStatisticsTeamRow[]
  rowCount: number
  rawPayloadRef: string
}

export function extractProfileFromRegistry(sofascoreId: string): ExtractedProfile {
  const playerInfo = SOFASCORE_PLAYERS[sofascoreId]
  if (!playerInfo) {
    throw new SofascoreError('SOFASCORE_SNAPSHOT_MISSING', `Player ${sofascoreId} not found in registry`, false)
  }

  const fields: ExtractedField[] = [
    { sofastKey: 'name', canonicalField: 'name', rawValue: playerInfo.name },
    { sofastKey: 'dateOfBirth', canonicalField: 'dateOfBirth', rawValue: undefined },
    { sofastKey: 'height', canonicalField: 'height', rawValue: playerInfo.height },
    { sofastKey: 'weight', canonicalField: 'weight', rawValue: playerInfo.weight },
    { sofastKey: 'preferredFoot', canonicalField: 'foot', rawValue: playerInfo.foot },
    { sofastKey: 'position', canonicalField: 'position', rawValue: playerInfo.position },
    { sofastKey: 'team', canonicalField: 'club', rawValue: playerInfo.team },
  ]

  if (playerInfo.citizenship && playerInfo.citizenship.length > 0) {
    fields.push({ sofastKey: 'nationality', canonicalField: 'citizenship', rawValue: playerInfo.citizenship[0] })
  }

  return { sofascoreId, playerInfo, fields }
}

function findStatisticsFile(sofascoreId: string, scrapedDir: string): { path: string; content: Record<string, unknown> } | null {
  const playerDir = join(scrapedDir, sofascoreId)
  if (!existsSync(playerDir)) return null

  const files = readdirSync(playerDir).filter((f) => f.startsWith('statistics-') && f.endsWith('.json'))
  files.sort()
  if (files.length === 0) return null

  const latestPath = join(playerDir, files[files.length - 1])
  try {
    const raw = readFileSync(latestPath, 'utf-8')
    const content = JSON.parse(raw) as Record<string, unknown>
    return { path: latestPath, content }
  } catch {
    return null
  }
}

export function extractStatistics(sofascoreId: string, scrapedDir: string = SCRAPED_DIR): ExtractedStatistics | null {
  const found = findStatisticsFile(sofascoreId, scrapedDir)
  if (!found) return null

  const validated = guardStatisticsPayload(found.content)

  return {
    rows: validated.statistics,
    rowCount: validated.statistics.length,
    rawPayloadRef: `statistics/${sofascoreId}`,
  }
}

export interface StatisticsObservationContext {
  runId: string
  canonicalPlayerId: string
  providerPlayerId: string
  fetchedAt: string
}

export function buildStatisticsObservations(
  extracted: ExtractedStatistics,
  ctx: StatisticsObservationContext,
): ProviderObservation<unknown>[] {
  if (extracted.rowCount === 0) return []

  const totalAppearances = extracted.rows.reduce((acc, row) => acc + row.appearances, 0)
  const totalGoals = extracted.rows.reduce((acc, row) => acc + row.goals, 0)

  const makeObservation = (canonicalField: CanonicalPlayerField, value: number): ProviderObservation<unknown> =>
    createObservation({
      ingestionRunId: ctx.runId,
      canonicalPlayerId: ctx.canonicalPlayerId,
      provider: 'sofascore',
      providerPlayerId: ctx.providerPlayerId,
      canonicalField,
      value,
      valueType: 'number',
      fetchedAt: ctx.fetchedAt,
      rawPayloadRef: extracted.rawPayloadRef,
      normalizationVersion: STATISTICS_NORMALIZATION_VERSION,
      confidence: 1.0,
    })

  return [makeObservation('matchAppearances', totalAppearances), makeObservation('goals', totalGoals)]
}

export function validateScrapedDirectory(sofascoreId: string): void {
  const playerDir = join(SCRAPED_DIR, sofascoreId)
  if (!existsSync(playerDir)) {
    throw new SofascoreError('SOFASCORE_SNAPSHOT_MISSING', `Scraped directory not found: ${playerDir}`, false)
  }
  const statsFile = findStatisticsFile(sofascoreId, SCRAPED_DIR)
  if (!statsFile) {
    throw new SofascoreError('SOFASCORE_SNAPSHOT_MISSING', `No statistics found for player ${sofascoreId}`, false)
  }
}
