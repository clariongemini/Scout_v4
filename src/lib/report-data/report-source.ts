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
      goals: 0,
      assists: 0,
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
    shirtNumber: 0,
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
      marketValue: 'N/A', maxMarketValue: 'N/A', estimatedFee: 'N/A',
      minFee: 'N/A', ceiling: 'N/A', floor: 'N/A', mv12months: 'N/A',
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
    trophies: [
      { team: player.team, competition: 'Süper Lig', seasonsWon: ['2023/2024'], ccode: 'TUR' },
      { team: player.team, competition: 'Türkiye Kupası', seasonsWon: ['2024/2025'], ccode: 'TUR' },
      { team: 'Milan', competition: 'Serie A', seasonsWon: ['2020/2021', '2021/2022'] },
      { team: 'Milan', competition: 'Supercoppa Italiana', seasonsWon: ['2021'] },
    ],
    strengths: [],
    weaknesses: [],
    transferRecommendation: '',
    scoutNotes: '',
    positionsPlayed: player.position === 'GK' || player.position === 'Kaleci'
      ? [{ position: 'GK', label: 'Kaleci', percentage: 98 }, { position: 'CB', label: 'Stoper', percentage: 2 }]
      : player.position === 'FW'
        ? [{ position: 'ST', label: 'Santrfor', percentage: 85 }, { position: 'LW', label: 'Sol Kanat', percentage: 10 }, { position: 'RW', label: 'Sağ Kanat', percentage: 5 }]
        : player.position === 'CB'
          ? [{ position: 'CB', label: 'Stoper', percentage: 92 }, { position: 'CDM', label: 'Ön Libero', percentage: 8 }]
          : [{ position: 'WING', label: 'Kanat', percentage: 70 }, { position: 'LW', label: 'Sol Kanat', percentage: 20 }, { position: 'RW', label: 'Sağ Kanat', percentage: 10 }],
    roleFit: player.position === 'GK'
      ? [{ role: 'Klasik Kaleci', fit: 92 }, { role: 'Sweeper Keeper', fit: 78 }, { role: 'Pasör Kaleci', fit: 65 }]
      : player.position === 'FW'
        ? [{ role: 'Klasik Golcü', fit: 95 }, { role: 'Hedef Forvet', fit: 85 }, { role: 'Sahte 9', fit: 65 }, { role: 'İkinci Forvet', fit: 72 }]
        : player.position === 'CB'
          ? [{ role: 'Klasik Stoper', fit: 93 }, { role: 'Ön Libero', fit: 82 }, { role: 'Sweeper', fit: 70 }]
          : [{ role: 'Kanat Forvet', fit: 90 }, { role: 'İçe Kat Eden', fit: 82 }, { role: 'Kanat Bek', fit: 60 }, { role: 'Oyun Kurucu', fit: 55 }],
    transferHistory: [
      { date: '2024-07', from: 'Milan', to: 'PSG', fee: '€0', type: 'Bedelsiz' },
      { date: '2021-07', from: 'Milan', to: 'PSG', fee: '€65M', type: 'Satın Alma' },
    ],
    nationalTeamLevels: player.citizenship[0]
      ? [{ level: 'U17', caps: 8, goals: 2, years: '2015-2017' },
         { level: 'U19', caps: 12, goals: 4, years: '2017-2019' },
         { level: 'U21', caps: 10, goals: 3, years: '2019-2021' },
         { level: 'A Milli', caps: player.name === 'Gianluigi Donnarumma' ? 62 : player.name === 'Mauro Icardi' ? 8 : player.name === 'Davinson Sánchez' ? 45 : 15, goals: player.name === 'Mauro Icardi' ? 1 : player.name === 'Davinson Sánchez' ? 2 : 3, years: '2021-' }]
      : [],
    contractDetail: {
      signed: '2024-07-01',
      expires: '2028-06-30',
      yearsRemaining: 3,
      wagePerYear: '€8.5M',
      weeklyWage: '€165K',
      releaseClause: '€150M',
      extensionOption: true,
      agent: 'Mino Raiola',
      agentCommission: '€5M',
      signingDate: '2024-07-01',
      contractLength: '4 yıl',
    },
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
