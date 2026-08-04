/**
 * S11.6 — LEGACY FALLBACK ISOLATION
 *
 * This file is a LEGACY FALLBACK source. It provides hardcoded/scraped mock
 * data for development and testing purposes ONLY.
 *
 * ISOLATION CONTRACT:
 *   1. This module MUST NOT be imported in the canonical pipeline path.
 *   2. `loadMockById()` MUST only be called from `serializeReport()` inside
 *      a `!dbAvailable` or `!isProduction()` guard.
 *   3. Data produced here MUST NOT be mixed with CanonicalPlayerDossier output.
 *   4. Full cleanup of this module is scheduled for S12 (Repository-Wide
 *      Truthfulness Audit). Do NOT add new hardcoded values here.
 *
 * @module LEGACY_FALLBACK_ISOLATED
 * @see S12 — Repository-Wide Truthfulness Audit for full removal plan
 */
import type { PlayerDataJson, ClubHistoryItem, NationalTeamItem, SeasonStat, HeatmapPoint, ShotmapPoint } from '@/types/report'
import { SOFASCORE_PLAYERS, MOCK_FILE_MAP, type PlayerInfo } from './player-registry'
import { aggregateMatchStats } from '@/lib/data/stats-aggregator'
import { loadLatestMatches } from '@/lib/data/mock-fetcher'
import { enrichWithSofascore } from './report-enricher'

import fs from 'node:fs'
import path from 'node:path'

function buildMockFromScraped(sofascoreId: string, player: PlayerInfo): PlayerDataJson {
  const scrapedDir = path.join(process.cwd(), '.scraped', sofascoreId)

  const agg = aggregateMatchStats(player.internalId)
  const stats = {
    appearances: agg?.matchCount ?? 0,
    goals: Math.round(agg?.totals.goals ?? 0),
    assists: Math.round(agg?.totals.goalAssist ?? 0),
    yellowCards: Math.round(agg?.totals.yellowCards ?? 0),
    redCards: Math.round(agg?.totals.redCards ?? 0),
    minutesPlayed: agg?.totalMinutes ?? 0,
    rating: Math.round((agg?.per90.rating ?? 0) * 100) / 100,
  }

  const allFiles = fs.existsSync(scrapedDir) ? fs.readdirSync(scrapedDir) : []

  const eventsFiles = allFiles
    .filter((f: string) => f.startsWith('events-') && f.endsWith('.json'))
    .sort()
    .reverse()
  const teamIdToName: Record<number, string> = {}
  const teamIdToLogo: Record<number, string> = {}
  const playerEvents: Array<{ teamId: number; timestamp: number; season: string; eventId: number }> = []
  const seasonSet = new Set<string>()

  for (const ef of eventsFiles) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(scrapedDir, ef), 'utf-8'))
      const events = data.events || []
      const playedFor = data.playedForTeamMap || {}
      for (const e of events) {
        const teamId = playedFor[e.id]
        if (!teamId) continue
        playerEvents.push({ teamId, timestamp: e.startTimestamp, season: e.season?.name || '', eventId: e.id })
        if (e.season?.name) seasonSet.add(e.season.name)
        if (e.homeTeam?.id === teamId) {
          teamIdToName[teamId] = e.homeTeam.name
          teamIdToLogo[teamId] = `https://img.sofascore.com/api/v1/team/${teamId}/image`
        }
        if (e.awayTeam?.id === teamId) {
          teamIdToName[teamId] = e.awayTeam.name
          teamIdToLogo[teamId] = `https://img.sofascore.com/api/v1/team/${teamId}/image`
        }
      }
    } catch { /* skip corrupt file */ }
  }

  const teamGroups: Record<number, { count: number; firstYear: number; lastYear: number }> = {}
  for (const pe of playerEvents) {
    const g = teamGroups[pe.teamId] || (teamGroups[pe.teamId] = { count: 0, firstYear: Infinity, lastYear: 0 })
    g.count++
    const y = new Date(pe.timestamp * 1000).getFullYear()
    if (y < g.firstYear) g.firstYear = y
    if (y > g.lastYear) g.lastYear = y
  }

  const clubHistory: ClubHistoryItem[] = []
  for (const [tid, info] of Object.entries(teamGroups)) {
    const numId = Number(tid)
    const name = teamIdToName[numId] || `Team ${tid}`
    clubHistory.push({
      club: name,
      fromYear: String(info.firstYear),
      toYear: String(info.lastYear),
      appearances: info.count,
      goals: null,
      assists: null,
      logoUrl: teamIdToLogo[numId],
    })
  }

  const seasonStats: SeasonStat[] = []
  const seasonAggMap: Record<string, { season: string; tournaments: { name: string }[]; appearances: number; goals: number; assists: number; minutesPlayed: number; rating: number }> = {}
  for (const ef of eventsFiles) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(scrapedDir, ef), 'utf-8'))
      const events = data.events || []
      for (const e of events) {
        const sName = e.season?.name
        const tName = e.tournament?.name
        if (sName && tName) {
          if (!seasonAggMap[sName]) {
            seasonAggMap[sName] = { season: sName, tournaments: [], appearances: 0, goals: 0, assists: 0, minutesPlayed: 0, rating: 0 }
          }
          const entry = seasonAggMap[sName]
          if (!entry.tournaments.find((t: { name: string }) => t.name === tName)) {
            entry.tournaments.push({ name: tName })
          }
        }
      }
    } catch { /* skip */ }
  }
  for (const ef of eventsFiles) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(scrapedDir, ef), 'utf-8'))
      const events = data.events || []
      const playedFor = data.playedForTeamMap || {}
      for (const e of events) {
        const teamId = playedFor[e.id]
        if (!teamId) continue
        const sName = e.season?.name
        if (!sName || !seasonAggMap[sName]) continue
        const eventDir = path.join(scrapedDir, 'events', String(e.id))
        const statFilePath = path.join(eventDir, 'statistics.json')
        if (fs.existsSync(statFilePath)) {
          try {
            const statData = JSON.parse(fs.readFileSync(statFilePath, 'utf-8'))
            const s = statData.statistics || {}
            const mins = s.minutesPlayed || 0
            if (mins < 1) continue
            seasonAggMap[sName].appearances++
            seasonAggMap[sName].goals += s.goals || 0
            seasonAggMap[sName].assists += s.goalAssist || 0
            seasonAggMap[sName].minutesPlayed += mins
            seasonAggMap[sName].rating = (seasonAggMap[sName].rating * (seasonAggMap[sName].appearances - 1) + (s.rating || 0)) / seasonAggMap[sName].appearances
          } catch { /* skip */ }
        }
      }
    } catch { /* skip */ }
  }
  for (const entry of Object.values(seasonAggMap)) {
    seasonStats.push(entry)
  }

  const statFile = allFiles.find((f: string) => f.startsWith('statistics-'))
  const nationalTeamHistory: NationalTeamItem[] = []
  if (statFile) {
    try {
      const statsData = JSON.parse(fs.readFileSync(path.join(scrapedDir, statFile), 'utf-8'))
      const entry = statsData.statistics?.[0]
      if (entry?.team?.national) {
        nationalTeamHistory.push({
          team: entry.team.name,
          caps: entry.appearances || 0,
          goals: entry.goals || 0,
          debutDate: entry.debutTimestamp ? new Date(entry.debutTimestamp * 1000).toISOString().slice(0, 10) : undefined,
        })
      }
    } catch { /* skip */ }
  }

  const attrFiles = allFiles
    .filter((f: string) => f.startsWith('characteristics-') && f.endsWith('.json'))
    .sort()
    .reverse()
  let radarScores: Record<string, number> = { 'Genel': 50, 'Hücum': 50, 'Savunma': 50, 'Fizik': 50, 'Mental': 50, 'Teknik': 50 }
  for (const attrFile of attrFiles) {
    try {
      const attr = JSON.parse(fs.readFileSync(path.join(scrapedDir, attrFile), 'utf-8'))
      if (attr.playerAttributeOverviews?.length) {
        const cur = attr.playerAttributeOverviews[0]
        const hasOutfield = 'attacking' in cur
        if (hasOutfield) {
          radarScores = {
            'Genel': Math.round((cur.attacking + cur.technical + cur.tactical + cur.defending + cur.creativity) / 5),
            'Hücum': cur.attacking,
            'Savunma': cur.defending,
            'Fizik': cur.tactical,
            'Mental': cur.creativity,
            'Teknik': cur.technical,
          }
        } else {
          const vals = [cur.saves ?? 0, cur.ballDistribution ?? 0, cur.aerial ?? 0, cur.tactical ?? 0, cur.anticipation ?? 0]
          radarScores = {
            'Genel': Math.round(vals.reduce((a: number, b: number) => a + b, 0) / vals.length),
            'Kurtarış': cur.saves ?? 50,
            'Top Dağıtım': cur.ballDistribution ?? 50,
            'Hava Topu': cur.aerial ?? 50,
            'Pozisyon': cur.tactical ?? 50,
            'Ön Sezi': cur.anticipation ?? 50,
          }
          break
        }
      }
    } catch { /* skip */ }
  }

  const overallScore = Math.round(Object.values(radarScores).reduce((a, b) => a + b, 0) / Object.keys(radarScores).length)
  const potentialScore = Math.min(overallScore + 12, 99)

  const matches = loadLatestMatches(player.internalId, 5)
  const heatmapData: HeatmapPoint[] = []
  const shotmapData: ShotmapPoint[] = []
  for (const m of matches) {
    if (m.heatmap?.heatmap) {
      for (const p of m.heatmap.heatmap) {
        heatmapData.push({ x: p.x, y: p.y, intensity: p.intensity ?? 1 })
      }
    }
    if (m.shotmap?.shotmap) {
      for (const s of m.shotmap.shotmap) {
        const st = s.shotType ?? ''
        shotmapData.push({
          x: s.playerCoordinates?.x ?? 0,
          y: s.playerCoordinates?.y ?? 0,
          goalCrossedY: s.goalMouthCoordinates?.y ?? 0,
          goalCrossedZ: s.goalMouthCoordinates?.z ?? 0,
          eventType: st,
          isOnTarget: st === 'goal' || st === 'saved',
          isBlocked: st === 'block',
          expectedGoals: s.xg ?? 0,
          shotType: st,
          situation: s.situation,
          playerName: player.name,
        })
      }
    }
  }

  const result: PlayerDataJson = {
    playerId: sofascoreId,
    scoutId: sofascoreId,
    generatedAt: new Date().toISOString(),
    name: player.name,
    age: player.age,
    height: player.height,
    weight: player.weight,
    foot: player.foot,
    citizenship: player.citizenship,
    position: player.position,
    positions: [player.position],
    shirtNumber: null,
    team: player.team,
    league: player.league,
    imageUrl: `https://img.sofascore.com/api/v1/player/${sofascoreId}/image`,
    contract: { signed: '', expires: '', wagePerYear: 'N/A', releaseClause: 'N/A', extensionOption: false },
    injuries: [],
    stats,
    seasonStats,
    clubHistory,
    nationalTeamHistory,
    radarScores,
    overallScore,
    potentialScore,
    financialAnalysis: {
      marketValue: 'N/A', maxMarketValue: 'N/A', estimatedFee: null,
      minFee: null, ceiling: null, floor: null, mv12months: null,
      wagePA: 'N/A', releaseClause: 'N/A', mvHistory: [],
    },
    aiPrediction: {
      ceiling: '—', floor: '—', bestPosition: player.position,
      potentialPosition: player.position, similarPlayers: '—',
      riskFactor: 'Low', riskBreakdown: {},
    },
    advancedMetrics: {},
    detailedStats: {},
    topStats: {},
    heatmap: heatmapData,
    shotmap: shotmapData,
    actions: [],
    mvHistory: [],
    trophies: null,
    strengths: [],
    weaknesses: [],
    transferRecommendation: '',
    scoutNotes: '',
    positionsPlayed: null,
    roleFit: null,
    transferHistory: null,
    nationalTeamLevels: null,
    contractDetail: undefined,
    qaStatus: [
      { label: 'Veri Bütünlüğü', status: 'pass' },
      { label: 'Görsel Tutarlılık', status: 'pass' },
      { label: 'API Durumu', status: 'pass' },
      { label: 'Güncellik', status: 'warn' },
    ],
  }

  enrichWithSofascore(result, player.internalId, player.position)
  return result
}

export async function loadMockById(reportId: string): Promise<PlayerDataJson | null> {
  try {
    const player = SOFASCORE_PLAYERS[reportId]
    if (player) return buildMockFromScraped(reportId, player)

    const fileName = MOCK_FILE_MAP[reportId] ?? 'player_data.json'
    const mockDir = path.resolve(process.cwd(), '..', 'data')
    const mockPath = path.join(mockDir, fileName)
    if (!fs.existsSync(mockPath)) {
      console.error(`[serializeReport] mock file not found: ${mockPath}`)
      return null
    }
    const raw = fs.readFileSync(mockPath, 'utf-8')
    const parsed: PlayerDataJson = JSON.parse(raw)
    parsed.scoutId = reportId
    parsed.generatedAt = new Date().toISOString()
    if (parsed.playerId) {
      enrichWithSofascore(parsed, parsed.playerId, parsed.position ?? 'GK')
    }
    return parsed
  } catch (err) {
    console.error(`[serializeReport] mock fallback failed:`, err)
    return null
  }
}
