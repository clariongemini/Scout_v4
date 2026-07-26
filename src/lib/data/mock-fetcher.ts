import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'
import type { SofascoreHeatmapResponse, SofascoreShotmapResponse, SofascorePlayerMatchStatsResponse } from '../scraping/types/sofascore'

const SCRAPED = join(process.cwd(), '.scraped')

// Bridges internal player_id → Sofascore numeric ID
const SOFASCORE_ID_MAP: Record<string, number> = {
  '31826': 824509, // Donnarumma (GK)
  '31827': 566102, // Sánchez (CB)
  '31828': 233114, // Icardi (FW)
  '31829': 904096, // Yılmaz (WING)
}

export interface MatchData {
  eventId: number
  home: string
  away: string
  heatmap?: SofascoreHeatmapResponse
  shotmap?: SofascoreShotmapResponse
  statistics?: SofascorePlayerMatchStatsResponse
}

function sofascoreId(playerId: string): number | null {
  if (SOFASCORE_ID_MAP[playerId]) return SOFASCORE_ID_MAP[playerId]
  const n = parseInt(playerId, 10)
  return n > 0 ? n : null
}

export function loadLatestMatches(playerId: string, max = 5): MatchData[] {
  const sid = sofascoreId(playerId)
  if (!sid) return []

  const dir = join(SCRAPED, String(sid), 'events')
  try {
    const eventDirs = readdirSync(dir).filter(d => /^\d+$/.test(d)).sort().reverse()

    const results: MatchData[] = []
    for (const eid of eventDirs) {
      if (results.length >= max) break
      const numId = parseInt(eid, 10)
      const edir = join(dir, eid)
      const files = readdirSync(edir)
      const result: MatchData = { eventId: numId, home: '', away: '' }
      for (const f of files) {
        const raw = readFileSync(join(edir, f), 'utf-8')
        if (f === 'heatmap.json') result.heatmap = JSON.parse(raw)
        if (f === 'shotmap.json') result.shotmap = JSON.parse(raw)
        if (f === 'statistics.json') {
          result.statistics = JSON.parse(raw)
          const s = result.statistics
          result.home = s?.team?.name ?? ''
        }
      }
      // Only include if it has at least heatmap or shotmap data
      if (result.heatmap?.heatmap?.length || result.shotmap?.shotmap?.length) {
        results.push(result)
      }
    }

    if (results.length === 0 && eventDirs.length > 0) {
      // Fallback: return the latest event with pure statistics
      const lastEid = eventDirs[0]
      const edir = join(dir, lastEid)
      const result: MatchData = { eventId: parseInt(lastEid, 10), home: '', away: '' }
      const files = readdirSync(edir)
      for (const f of files) {
        const raw = readFileSync(join(edir, f), 'utf-8')
        if (f === 'statistics.json') {
          result.statistics = JSON.parse(raw)
          result.home = result.statistics?.team?.name ?? ''
        }
      }
      results.push(result)
    }

    return results
  } catch {
    return []
  }
}
