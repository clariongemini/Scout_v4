export interface PlayerInfo {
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
}

export const SOFASCORE_PLAYERS: Record<string, PlayerInfo> = {
  '233114': { internalId: '31828', name: 'Mauro Icardi', position: 'FW', team: 'Galatasaray', league: 'Süper Lig', foot: 'Right', height: 180, weight: 75, age: 31, citizenship: ['Argentina'] },
  '566102': { internalId: '31827', name: 'Davinson Sánchez', position: 'CB', team: 'Galatasaray', league: 'Süper Lig', foot: 'Right', height: 187, weight: 84, age: 29, citizenship: ['Colombia'] },
  '824509': { internalId: '31826', name: 'Gianluigi Donnarumma', position: 'GK', team: 'PSG', league: 'Ligue 1', foot: 'Left', height: 196, weight: 90, age: 26, citizenship: ['Italy'] },
  '904096': { internalId: '31829', name: 'Barış Alper Yılmaz', position: 'WING', team: 'Galatasaray', league: 'Süper Lig', foot: 'Right', height: 186, weight: 77, age: 24, citizenship: ['Turkey'] },
}

export const MOCK_FILE_MAP: Record<string, string> = {
  '00000000-0000-0000-0000-000000000100': 'player_data.json',
  '00000000-0000-0000-0000-000000000200': 'player_data_cb.json',
  '00000000-0000-0000-0000-000000000300': 'player_data_fw.json',
  '00000000-0000-0000-0000-000000000400': 'player_data_wing.json',
}

// Reverse map: internalId → sofascore numeric ID (used by stats-aggregator and mock-fetcher)
export const SOFASCORE_ID_MAP: Record<string, number> = {
  '31826': 824509,
  '31827': 566102,
  '31828': 233114,
  '31829': 904096,
}
