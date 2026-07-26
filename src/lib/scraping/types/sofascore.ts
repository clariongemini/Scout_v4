// ============================================================================
// Sofascore API — Network Interception DTOs
// Captures raw JSON structures returned by www.sofascore.com XHR/Fetch calls.
// ============================================================================

export interface PlayerCoordinates {
  x: number
  y: number
  z?: number
}

export interface GoalMouthCoordinates {
  x: number
  y: number
  z: number
}

export interface ShotDraw {
  start: { x: number; y: number }
  end: { x: number; y: number }
  goal: { x: number; y: number }
}

export interface SofascorePlayerResponse {
  player?: {
    id: number
    name: string
    slug?: string
    shortName?: string
    position?: string
    jerseyNumber?: string
    dateOfBirth?: string
    height?: number
    weight?: number
    preferredFoot?: string
    nationality?: string
    team?: { id: number; name: string; slug?: string }
    shirtNumber?: number
    age?: number
    imageUrl?: string
    placeOfBirth?: string
    [key: string]: unknown
  }
  [key: string]: unknown
}

export interface SofascoreStatisticsResponse {
  statistics?: {
    total?: Record<string, unknown>
    average?: Record<string, unknown>
    [key: string]: unknown
  }
  [key: string]: unknown
}

export interface SofascoreHeatmapResponse {
  heatmap?: Array<{
    x: number
    y: number
    intensity?: number
    [key: string]: unknown
  }>
  [key: string]: unknown
}

export interface SofascoreShotBase {
  player?: {
    id: number
    name: string
    slug: string
    position: string
    [key: string]: unknown
  }
  shotType?: string
  situation?: string
  playerCoordinates?: PlayerCoordinates
  goalMouthCoordinates?: GoalMouthCoordinates
  bodyPart?: string
  goalMouthLocation?: string
  xg?: number
  xgot?: number
  draw?: ShotDraw
  time?: number
  timeSeconds?: number
  incidentType?: string
  isHome?: boolean
  id?: number
  [key: string]: unknown
}

export interface SofascoreShotmapResponse {
  shotmap?: SofascoreShotBase[]
  [key: string]: unknown
}

export interface SofascoreEventResponse {
  events?: Array<{
    id: number
    customId?: string
    slug?: string
    homeTeam?: { name: string; slug: string; id: number; [key: string]: unknown }
    awayTeam?: { name: string; slug: string; id: number; [key: string]: unknown }
    hasEventPlayerHeatMap?: boolean
    hasEventPlayerStatistics?: boolean
    startTimestamp?: number
    tournament?: { name?: string; [key: string]: unknown }
    season?: { name?: string; [key: string]: unknown }
    [key: string]: unknown
  }>
  hasNextPage?: boolean
  [key: string]: unknown
}

export interface SofascoreCharacteristicsResponse {
  positive?: Array<{ rank: number; type: string; [key: string]: unknown }>
  negative?: Array<{ rank: number; type: string; [key: string]: unknown }>
  positions?: string[]
  averageAttributeOverviews?: Array<{
    attacking: number
    defending: number
    tactical: number
    technical: number
    creativity: number
    position: string
    yearShift: number
    [key: string]: unknown
  }>
  playerAttributeOverviews?: Array<{
    attacking: number
    defending: number
    tactical: number
    technical: number
    creativity: number
    position: string
    yearShift: number
    [key: string]: unknown
  }>
  [key: string]: unknown
}

export interface SofascoreSeasonResponse {
  uniqueTournaments?: Array<{
    id?: number
    name?: string
    slug?: string
    category?: { name?: string; [key: string]: unknown }
    [key: string]: unknown
  }>
  [key: string]: unknown
}

export interface SofascorePlayerMatchStatsResponse {
  player?: { id: number; name: string; position: string; [key: string]: unknown }
  team?: { name: string; slug: string; id: number; [key: string]: unknown }
  statistics?: Record<string, unknown>
  [key: string]: unknown
}

export type SofascoreEndpointResponse =
  | SofascorePlayerResponse
  | SofascoreStatisticsResponse
  | SofascoreHeatmapResponse
  | SofascoreShotmapResponse
  | SofascoreEventResponse
  | SofascoreCharacteristicsResponse
  | SofascoreSeasonResponse
  | SofascorePlayerMatchStatsResponse

export interface InterceptedPayload {
  url: string
  endpointType: SofascoreEndpointType
  status: number
  body: SofascoreEndpointResponse
  capturedAt: string
  playerId: number
}

export type SofascoreEndpointType =
  | 'player'
  | 'statistics'
  | 'heatmap'
  | 'shotmap'
  | 'events'
  | 'characteristics'
  | 'season'
  | 'unknown'
