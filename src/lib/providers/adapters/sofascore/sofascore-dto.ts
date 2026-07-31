export interface ScrapedPlayerPayload {
  url: string
  endpointType: string
  status: number
  body: {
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
  capturedAt: string
  playerId: number
}

export interface ScrapedStatisticsTeamRow {
  team: {
    id: number
    name: string
    slug?: string
    shortName?: string
    gender?: string
    nameCode?: string
    ranking?: number
    national?: boolean
    [key: string]: unknown
  }
  appearances: number
  goals: number
  debutTimestamp: number
  [key: string]: unknown
}

export interface ScrapedStatisticsPayload {
  statistics: ScrapedStatisticsTeamRow[]
  [key: string]: unknown
}

export interface ScrapedCharacteristicsPayload {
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

export type ScrapedPayload =
  | ScrapedPlayerPayload
  | ScrapedStatisticsPayload
  | ScrapedCharacteristicsPayload
