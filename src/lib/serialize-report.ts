import { createClient } from '@/lib/supabase/server'
import { buildAdvancedMetrics, aggregateMatchStats } from '@/lib/data/stats-aggregator'
import { loadLatestMatches } from '@/lib/data/mock-fetcher'
import type {
  PlayerDataJson,
  AdvancedMetrics,
  DetailedStats,
  FinancialAnalysis,
  AiPrediction,
  MvHistoryItem,
  Stats,
  SeasonStat,
  ClubHistoryItem,
  NationalTeamItem,
  HeatmapPoint,
  ShotmapPoint,
} from '@/types/report'

// ─── Raw row type from v_report_full (avoids Supabase type resolution issues) ─
interface ReportFullRow {
  report_id: string
  report_id_external: string | null
  status: string | null
  version: number | null
  overall_score: number | null
  potential_score: number | null
  transfer_recommendation: string | null
  scout_notes: string | null
  risk_factor: string | null
  ai_ceiling: number | null
  ai_floor: number | null
  ai_best_position: string | null
  ai_similar_players: string | null
  season: string | null
  data_sources: string[] | null
  scout_handle: string | null
  scout_name: string | null
  player_id: string | null
  player_name: string | null
  position: string | null
  height_cm: number | null
  weight_kg: number | null
  foot: string | null
  citizenship: string[] | null
  team_name: string | null
  league_name: string | null
  market_value_raw: string | null
  market_value_num: number | null
  image_url: string | null
  birth_date: string | null
  age: number | null
  shot_stopping: number | null
  distribution: number | null
  area_control: number | null
  reflexes: number | null
  agility: number | null
  decision_making: number | null
  contract_json: unknown
  club_history: unknown
  national_team: unknown
  mv_history: unknown
  injuries: unknown
  trophies: unknown
  season_stats: unknown
  traits: unknown
  metrics: unknown
  actions: unknown
  shotmap: unknown
  heatmap: unknown
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function safeJsonArray<T>(val: unknown): T[] {
  if (!val) return []
  if (Array.isArray(val)) return val as T[]
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      return Array.isArray(parsed) ? (parsed as T[]) : []
    } catch {
      return []
    }
  }
  return []
}

function safeJsonObj<T extends Record<string, unknown>>(val: unknown): T {
  if (!val || typeof val !== 'object') return {} as T
  return val as T
}

function num(val: unknown, fallback = 0): number {
  const n = Number(val)
  return Number.isFinite(n) ? n : fallback
}

function str(val: unknown, fallback = ''): string {
  return val ? String(val) : fallback
}

function percentileOf(metrics: Record<string, any>, key: string, fallback = 0): number {
  return num(metrics[key]?.percentile ?? metrics[key]?.percentile ?? fallback)
}

// ─── Metric group keys for detailedStats ────────────────────────────────────

const SAVING_KEYS = new Set([
  'saves', 'goals_conceded', 'clean_sheets', 'penalty_saves',
  'save_percentage', 'psxg', 'psxg_minus_ga', 'shots_on_target_against',
])

const PASSING_KEYS = new Set([
  'successful_passes', 'successful_passes_accuracy', 'long_balls_accurate',
  'long_ball_succeeeded_accuracy', 'passes_into_box', 'goal_kicks', 'throws',
])

const POSSESSION_KEYS = new Set([
  'aerials_won', 'aerials_won_percent', 'touches', 'claims',
  'punches', 'sweeper_actions', 'duel_won',
])

const DISCIPLINE_KEYS = new Set(['yellow_cards', 'red_cards'])

// ─── Advanced metric keys (explicitly GK) ───────────────────────────────────

const ADVANCED_KEYS = new Set([
  'psxgGa', 'crossClaimingPct', 'launchPct', 'sweeperActionsOutsideBox',
  'passUnderPressure', 'goalKickAccuracy', 'throwsAccurate',
  'defensiveActionsOutsideBox', 'avgGoalKickDistance', 'maxSpeedKmH',
  'avgDistanceCoveredKm', 'penaltySaveRatio', 'claimSuccessRate',
])

// ─── Sofascore mock players (numeric ID → player info) ────────────────────

const SOFASCORE_PLAYERS: Record<string, {
  internalId: string
  name: string
  position: string
  team: string
  league: string
  foot: string
  height: number
  weight: number
  age: number
  citizenship: string[]
}> = {
  '233114': { internalId: '31828', name: 'Mauro Icardi', position: 'FW', team: 'Galatasaray', league: 'Süper Lig', foot: 'Right', height: 180, weight: 75, age: 31, citizenship: ['Argentina'] },
  '566102': { internalId: '31827', name: 'Davinson Sánchez', position: 'CB', team: 'Galatasaray', league: 'Süper Lig', foot: 'Right', height: 187, weight: 84, age: 29, citizenship: ['Colombia'] },
  '824509': { internalId: '31826', name: 'Gianluigi Donnarumma', position: 'GK', team: 'PSG', league: 'Ligue 1', foot: 'Left', height: 196, weight: 90, age: 26, citizenship: ['Italy'] },
  '904096': { internalId: '31829', name: 'Barış Alper Yılmaz', position: 'WING', team: 'Galatasaray', league: 'Süper Lig', foot: 'Right', height: 186, weight: 77, age: 24, citizenship: ['Turkey'] },
}

// ─── Legacy UUID → mock file mapping ──────────────────────────────────────

const MOCK_FILE_MAP: Record<string, string> = {
  '00000000-0000-0000-0000-000000000100': 'player_data.json',
  '00000000-0000-0000-0000-000000000200': 'player_data_cb.json',
  '00000000-0000-0000-0000-000000000300': 'player_data_fw.json',
  '00000000-0000-0000-0000-000000000400': 'player_data_wing.json',
}

function enrichWithSofascore(
  target: { advancedMetrics: AdvancedMetrics; detailedStats: DetailedStats },
  playerId: string,
  position: string
): void {
  const { advancedMetrics: sa, detailedStats: sd } = buildAdvancedMetrics(playerId, position)
  for (const [key, val] of Object.entries(sa)) {
    target.advancedMetrics[key] = val as any
  }
  for (const [group, stats] of Object.entries(sd)) {
    target.detailedStats[group as keyof DetailedStats] = stats as any
  }
}

function buildMockFromScraped(sofascoreId: string, player: typeof SOFASCORE_PLAYERS[string]): PlayerDataJson {
  const fs = require('fs') as typeof import('fs')
  const path = require('path') as typeof import('path')
  const scrapedDir = path.join(process.cwd(), '.scraped', sofascoreId)

  const agg = aggregateMatchStats(player.internalId)
  const stats: Stats = {
    appearances: agg?.matchCount ?? 0,
    goals: Math.round(agg?.totals.goals ?? 0),
    assists: Math.round(agg?.totals.goalAssist ?? 0),
    yellowCards: Math.round(agg?.totals.yellowCards ?? 0),
    redCards: Math.round(agg?.totals.redCards ?? 0),
    minutesPlayed: agg?.totalMinutes ?? 0,
    rating: Math.round((agg?.per90.rating ?? 0) * 100) / 100,
  }

  // ── Read all scraped files ──
  const allFiles = fs.existsSync(scrapedDir) ? fs.readdirSync(scrapedDir) : []

  // ── Club history from events ──
  const eventsFiles = allFiles.filter(f => f.startsWith('events-') && f.endsWith('.json'))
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

  // ── Per-season aggregated stats ──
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
  // Enrich with per-season stats from event statistics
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
        // Try to read per-event statistics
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

  // ── National team from statistics file ──
  const statFile = allFiles.find(f => f.startsWith('statistics-'))
  let nationalTeamHistory: NationalTeamItem[] = []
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

  // ── Radar scores from attribute overviews ──
  // Pick the characteristics file that has playerAttributeOverviews (not positive/negative)
  const attrFiles = allFiles.filter(f => f.startsWith('characteristics-') && f.endsWith('.json'))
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

  // ── Heatmap / Shotmap ──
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

async function loadMockById(reportId: string): Promise<PlayerDataJson | null> {
  try {
    const player = SOFASCORE_PLAYERS[reportId]
    if (player) return buildMockFromScraped(reportId, player)

    const fs = await import('node:fs')
    const path = await import('node:path')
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

// ─── Serializer ─────────────────────────────────────────────────────────────

export async function serializeReport(
  reportId: string
): Promise<PlayerDataJson | null> {
  let supabase
  try {
    const { createClient } = await import('@/lib/supabase/server')
    supabase = await createClient()
  } catch {
    return loadMockById(reportId)
  }

  const { data: raw, error } = await supabase
    .from('v_report_full')
    .select('*')
    .eq('report_id', reportId)
    .single()

  if (error || !raw) {
    console.error(`[serializeReport] ${reportId}:`, error)
    return loadMockById(reportId)
  }

  const row = raw as unknown as ReportFullRow

  // ── Parse compound JSONB fields ───────────────────────────────────────────

  const metrics = safeJsonObj<Record<string, any>>(row.metrics)
  const clubHistoryArr = safeJsonArray<any>(row.club_history)
  const nationalTeamArr = safeJsonArray<any>(row.national_team)
  const mvHistoryArr = safeJsonArray<any>(row.mv_history)
  const injuriesArr = safeJsonArray<any>(row.injuries)
  const trophiesArr = safeJsonArray<any>(row.trophies)
  const seasonStatsArr = safeJsonArray<any>(row.season_stats)
  const traitsArr = safeJsonArray<any>(row.traits)
  const actionsArr = safeJsonArray<any>(row.actions)
  const shotmapArr = safeJsonArray<any>(row.shotmap)
  const heatmapArr = safeJsonArray<any>(row.heatmap)
  const contractObj = safeJsonObj<Record<string, any>>(row.contract_json)

  // ── Build advancedMetrics ─────────────────────────────────────────────────

  const advancedMetrics: AdvancedMetrics = {}
  for (const key of ADVANCED_KEYS) {
    if (metrics[key] !== undefined) {
      advancedMetrics[key] = metrics[key] as any
    }
  }

  // ── Build detailedStats from metric groups ────────────────────────────────

  const detailedStats: DetailedStats = {}

  const savingStats: Record<string, { total: number; percentile: number }> = {}
  const passingStats: Record<string, { total: number; percentile: number }> = {}
  const possessionStats: Record<string, { total: number; percentile: number }> = {}
  const disciplineStats: Record<string, { total: number; percentile: number }> = {}

  for (const [key, val] of Object.entries(metrics)) {
    if (!val || typeof val !== 'object') continue
    const entry = val as { total?: number; percentile?: number }
    if (SAVING_KEYS.has(key)) savingStats[key] = { total: num(entry.total), percentile: num(entry.percentile) }
    if (PASSING_KEYS.has(key)) passingStats[key] = { total: num(entry.total), percentile: num(entry.percentile) }
    if (POSSESSION_KEYS.has(key)) possessionStats[key] = { total: num(entry.total), percentile: num(entry.percentile) }
    if (DISCIPLINE_KEYS.has(key)) disciplineStats[key] = { total: num(entry.total), percentile: num(entry.percentile) }
  }

  if (Object.keys(savingStats).length) detailedStats.saving = savingStats
  if (Object.keys(passingStats).length) detailedStats.passing = passingStats
  if (Object.keys(possessionStats).length) detailedStats.possession = possessionStats
  if (Object.keys(disciplineStats).length) detailedStats.discipline = disciplineStats

  // ── Enrich with Sofascore match-level statistics (xG, xA, physical, GK) ──
  if (row.player_id) {
    enrichWithSofascore(
      { advancedMetrics, detailedStats },
      row.player_id,
      row.position ?? 'GK'
    )
  }

  // ── Build topStats ────────────────────────────────────────────────────────

  const topStats: Record<string, { total: number | null; percentile: number }> = {}
  for (const [key, val] of Object.entries(metrics)) {
    if (!val || typeof val !== 'object') continue
    const entry = val as { total?: number; percentile?: number }
    topStats[key] = { total: entry.total ?? null, percentile: num(entry.percentile) }
  }

  // ── Build financialAnalysis ───────────────────────────────────────────────

  const mvValue = num(row.market_value_num)
  const maxMv = mvHistoryArr.reduce((max: number, m: any) => Math.max(max, num(m.value_num)), 0)

  const financialAnalysis: FinancialAnalysis = {
    marketValue: mvValue ? `€${mvValue.toFixed(1)}m` : str(row.market_value_raw, 'N/A'),
    maxMarketValue: maxMv ? `€${maxMv.toFixed(1)}m` : 'N/A',
    estimatedFee: mvValue ? `€${(mvValue * 1.2).toFixed(1)}m` : 'N/A',
    minFee: mvValue ? `€${(mvValue * 0.85).toFixed(1)}m` : 'N/A',
    ceiling: mvValue ? `€${(mvValue * 1.8).toFixed(1)}m` : 'N/A',
    floor: mvValue ? `€${(mvValue * 0.6).toFixed(1)}m` : 'N/A',
    mv12months: mvValue ? `€${(mvValue * 1.4).toFixed(1)}m` : 'N/A',
    wagePA: str(contractObj.wage_per_year_raw, 'N/A'),
    releaseClause: str(contractObj.release_clause_raw, 'N/A'),
    mvHistory: mvHistoryArr.map((m: any) => ({
      date: str(m.recorded_at),
      value: num(m.value_num) * 1_000_000,
      team: str(m.team_name),
    })),
  }

  // ── Build aiPrediction ────────────────────────────────────────────────────

  const aiPrediction: AiPrediction = {
    ceiling: str(row.ai_ceiling ? `${row.ai_ceiling}/100` : '—'),
    floor: str(row.ai_floor ? `${row.ai_floor}/100` : '—'),
    bestPosition: str(row.position),
    potentialPosition: str(row.ai_best_position ?? row.position),
    similarPlayers: str(row.ai_similar_players, '—'),
    riskFactor: str(row.risk_factor, 'Low'),
    riskBreakdown: {},
  }

  // ── Build radarScores ─────────────────────────────────────────────────────

  const radarScores: Record<string, number> = {
    'Şut Çıkarma': num(row.shot_stopping, 50),
    'Dağıtım': num(row.distribution, 50),
    'Alan Hakimiyeti': num(row.area_control, 50),
    'Refleks': num(row.reflexes, 50),
    'Çeviklik': num(row.agility, 50),
    'Karar Verme': num(row.decision_making, 50),
  }

  const overall = num(row.overall_score, Math.round(Object.values(radarScores).reduce((a, b) => a + b, 0) / 6))
  const potential = num(row.potential_score, Math.min(overall + 12, 99))

  // ── Build strengths / weaknesses from traits ──────────────────────────────

  const strengths: string[] = []
  const weaknesses: string[] = []
  for (const t of traitsArr) {
    if (t.trait_type === 'strength') strengths.push(str(t.description))
    else if (t.trait_type === 'weakness') weaknesses.push(str(t.description))
  }

  // ── Assemble ──────────────────────────────────────────────────────────────

  const result: PlayerDataJson = {
    playerId: str(row.player_id),
    scoutId: str(row.report_id),
    generatedAt: new Date().toISOString(),
    name: str(row.player_name, 'Unknown Player'),
    firstName: str(row.player_name ?? '').split(' ')[0] || undefined,
    lastName: str(row.player_name ?? '').split(' ').slice(1).join(' ') || undefined,
    age: num(row.age, 25),
    birthDate: str(row.birth_date ?? ''),
    height: num(row.height_cm, 180),
    weight: num(row.weight_kg, 75),
    foot: str(row.foot, 'Right'),
    citizenship: (row.citizenship as string[]) || [],
    position: str(row.position, 'GK'),
    positions: [str(row.position, 'GK')],
    shirtNumber: 0,
    team: str(row.team_name, 'N/A'),
    league: str(row.league_name, 'N/A'),
    imageUrl: str(row.image_url ?? ''),
    marketValue: financialAnalysis.marketValue,
    marketValueCurrency: 'EUR',
    contract: {
      signed: str(contractObj.signed_date ?? ''),
      expires: str(contractObj.expiry_date ?? ''),
      wagePerYear: str(contractObj.wage_per_year_raw, 'N/A'),
      releaseClause: str(contractObj.release_clause_raw, 'N/A'),
      extensionOption: Boolean(contractObj.extension_option),
    },
    injuries: injuriesArr.map((i: any) => ({
      type: str(i.injury_type),
      startDate: str(i.start_date ?? ''),
      endDate: str(i.end_date ?? ''),
      daysMissed: num(i.days_missed, 0),
      gamesMissed: num(i.games_missed, 0),
    })),
    stats: {
      appearances: num(metrics.appearances?.total ?? seasonStatsArr.reduce((s: number, ss: any) => s + num(ss.appearances), 0)),
      goals: num(metrics.goals?.total ?? 0),
      assists: num(metrics.assists?.total ?? 0),
      yellowCards: num(metrics.yellow_cards?.total ?? 0),
      redCards: num(metrics.red_cards?.total ?? 0),
      minutesPlayed: num(metrics.minutes_played?.total ?? seasonStatsArr.reduce((s: number, ss: any) => s + num(ss.minutes), 0)),
      rating: num(metrics.rating?.total ?? seasonStatsArr.reduce((s: number, ss: any) => s + num(ss.rating), 0) / Math.max(seasonStatsArr.length, 1)),
    },
    seasonStats: seasonStatsArr.map((s: any) => ({
      season: str(s.season),
      tournaments: (s.tournaments as string[] || []).map((t: string) => ({ name: t })),
    })),
    clubHistory: clubHistoryArr.map((c: any) => ({
      club: str(c.club_name),
      fromYear: str(c.from_year),
      toYear: str(c.to_year ?? undefined),
      appearances: num(c.appearances),
      goals: num(c.goals),
      assists: num(c.assists),
      feeRaw: str(c.fee_raw ?? undefined),
      feeNum: num(c.fee_num, undefined as unknown as number) || undefined,
    })),
    nationalTeamHistory: nationalTeamArr.map((n: any) => ({
      team: str(n.team_name),
      caps: num(n.caps),
      goals: num(n.goals),
      debutDate: str(n.debut_date ?? undefined),
    })),
    radarScores,
    overallScore: overall,
    potentialScore: potential,
    financialAnalysis,
    aiPrediction,
    advancedMetrics,
    detailedStats,
    topStats,
    heatmap: heatmapArr.map((h: any) => ({ x: num(h.x), y: num(h.y), intensity: num(h.intensity, 1) })),
    shotmap: shotmapArr.map((s: any) => ({
      x: num(s.x),
      y: num(s.y),
      goalCrossedY: num(s.goal_crossed_y),
      goalCrossedZ: num(s.goal_crossed_z),
      eventType: str(s.event_type),
      isOnTarget: Boolean(s.is_on_target),
      isBlocked: Boolean(s.is_blocked),
      expectedGoals: num(s.expected_goals),
      shotType: str(s.shot_type ?? undefined),
      situation: str(s.situation ?? undefined),
      playerName: str(s.player_name ?? undefined),
      teamColor: str(s.team_color ?? undefined),
      matchDate: str(s.match_date ?? undefined),
    })),
    actions: actionsArr.map((a: any) => ({ x: num(a.x), y: num(a.y), type: str(a.action_type) })),
    mvHistory: mvHistoryArr.map((m: any) => ({
      date: str(m.recorded_at),
      value: num(m.value_num) * 1_000_000,
      team: str(m.team_name ?? undefined),
    })),
    trophies: trophiesArr.map((t: any) => ({
      team: str(t.team_name),
      competition: str(t.competition),
      seasonsWon: (t.seasons_won as string[]) || [],
      ccode: str(t.ccode ?? undefined),
    })),
    strengths,
    weaknesses,
    transferRecommendation: str(row.transfer_recommendation, ''),
    scoutNotes: str(row.scout_notes, ''),
    positionsPlayed: [],
    roleFit: [],
    transferHistory: [],
    nationalTeamLevels: [],
    contractDetail: {
      signed: str(contractObj.signed_date ?? ''),
      expires: str(contractObj.expiry_date ?? ''),
      yearsRemaining: 0,
      wagePerYear: str(contractObj.wage_per_year_raw, 'N/A'),
      weeklyWage: 'N/A',
      releaseClause: str(contractObj.release_clause_raw, 'N/A'),
      extensionOption: Boolean(contractObj.extension_option),
      agent: str(row.player_name ?? ''),
      agentCommission: 'N/A',
    },
    qaStatus: [
      { label: 'Veri Bütünlüğü', status: 'pass' as const },
      { label: 'API Durumu', status: 'pass' as const },
      { label: 'Güncellik', status: 'warn' as const },
    ],
  }

  return result
}
